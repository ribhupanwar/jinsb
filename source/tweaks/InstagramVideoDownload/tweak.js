// Instagram Video Download - Long press to save videos to camera roll
// Target: com.instagram.Instagram
// Actually downloads video data and verifies save to camera roll

log("InstagramVideoDownload: starting on", device.model, "iOS", device.system);

const VideoPlayerClass = "IGVideoPlayerViewController";
const VideoViewClass = "IGVideoView";
const ReelsClass = "IGReelsViewController";
const FeedItemClass = "IGFeedItemCell";

let longPressRecognizers = new Map();
let currentVideoURL = null;
let currentVideoView = null;
let isDownloading = false;

function downloadAndSaveVideo(url) {
  if (!url || isDownloading) return;
  
  isDownloading = true;
  showHapticFeedback();
  showAlert("Downloading...", "Fetching video data...");
  
  const NSURL = cls("NSURL");
  const NSURLSession = cls("NSURLSession");
  const NSFileManager = cls("NSFileManager");
  const NSTemporaryDirectory = cls("NSTemporaryDirectory");
  const PHPhotoLibrary = cls("PHPhotoLibrary");
  const PHAssetChangeRequest = cls("PHAssetChangeRequest");
  
  const session = NSURLSession.sharedSession();
  const requestURL = NSURL.URLWithString_(url);
  
  const task = session.dataTaskWithURL_completionHandler_(requestURL, (data, response, error) => {
    isDownloading = false;
    
    if (error) {
      log("InstagramVideoDownload: download error", error);
      showAlert("Download Failed", "Error: " + error.localizedDescription());
      return;
    }
    
    if (!data || data.length() === 0) {
      log("InstagramVideoDownload: empty data received");
      showAlert("Download Failed", "No video data received");
      return;
    }
    
    const tempDir = NSTemporaryDirectory();
    const fileName = "instavid_" + Date.now() + ".mp4";
    const filePath = tempDir.stringByAppendingPathComponent_(fileName);
    const fileURL = NSURL.fileURLWithPath_(filePath);
    
    const writeSuccess = data.writeToURL_atomically_(fileURL, true);
    if (!writeSuccess) {
      log("InstagramVideoDownload: failed to write temp file");
      showAlert("Download Failed", "Could not save temporary file");
      return;
    }
    
    log("InstagramVideoDownload: downloaded", data.length(), "bytes to", filePath);
    
    const library = PHPhotoLibrary.sharedPhotoLibrary();
    let saveError = null;
    let assetPlaceholder = null;
    
    library.performChangesAndWait_error_(() => {
      const request = PHAssetChangeRequest.creationRequestForAssetFromVideoAtFileURL_(fileURL);
      assetPlaceholder = request.placeholderForCreatedAsset();
    }, (err) => {
      saveError = err;
    });
    
    try {
      NSFileManager.defaultManager().removeItemAtURL_error_(fileURL, null);
    } catch (e) {}
    
    if (saveError) {
      log("InstagramVideoDownload: camera roll save error", saveError);
      showAlert("Save Failed", "Could not save to camera roll: " + saveError.localizedDescription());
      return;
    }
    
    if (!assetPlaceholder) {
      log("InstagramVideoDownload: no asset placeholder returned");
      showAlert("Save Failed", "Video saved but no confirmation received");
      return;
    }
    
    log("InstagramVideoDownload: successfully saved to camera roll");
    showHapticFeedback();
    showAlert("Video Saved", "Successfully saved to camera roll ✓");
  });
  
  task.resume();
}

function showHapticFeedback() {
  if (!pref("haptic")) return;
  const UIImpactFeedbackGenerator = cls("UIImpactFeedbackGenerator");
  const generator = UIImpactFeedbackGenerator.alloc().initWithStyle_(0);
  generator.prepare();
  generator.impactOccurred();
}

function showAlert(title, message) {
  const UIAlertController = cls("UIAlertController");
  const alert = UIAlertController.alertControllerWithTitle_message_preferredStyle_(title, message, 1);
  const UIAlertAction = cls("UIAlertAction");
  const okAction = UIAlertAction.actionWithTitle_style_handler_("OK", 0, null);
  alert.addAction_(okAction);
  
  const keyWindow = cls("UIApplication").sharedApplication().keyWindow();
  const rootVC = keyWindow.rootViewController();
  rootVC.presentViewController_animated_completion_(alert, true, null);
}

function addLongPressToView(view) {
  if (longPressRecognizers.has(view)) return;
  
  const UILongPressGestureRecognizer = cls("UILongPressGestureRecognizer");
  const recognizer = UILongPressGestureRecognizer.alloc().initWithTarget_action_(null, "handleLongPress:");
  recognizer.setMinimumPressDuration_(0.8);
  recognizer.setDelegate_(null);
  
  recognizer.handleLongPress = (gesture) => {
    if (gesture.state() !== 1) return;
    
    if (!pref("enabled") || isDownloading) return;
    
    if (currentVideoURL) {
      downloadAndSaveVideo(currentVideoURL);
    } else {
      showAlert("No Video Found", "Could not detect a video. Play the video first, then long press.");
    }
  };
  
  view.addGestureRecognizer_(recognizer);
  longPressRecognizers.set(view, recognizer);
  log("InstagramVideoDownload: added long press to", view);
}

function removeLongPressFromView(view) {
  const recognizer = longPressRecognizers.get(view);
  if (recognizer) {
    view.removeGestureRecognizer_(recognizer);
    longPressRecognizers.delete(view);
  }
}

function findVideoURL(fromView) {
  try {
    const AVPlayerLayer = cls("AVPlayerLayer");
    const AVPlayer = cls("AVPlayer");
    const AVPlayerItem = cls("AVPlayerItem");
    const AVAsset = cls("AVAsset");
    const AVURLAsset = cls("AVURLAsset");
    
    for (const layer of fromView.layer().sublayers() || []) {
      if (layer.isKindOfClass_(AVPlayerLayer)) {
        const player = layer.player();
        if (player && player.isKindOfClass_(AVPlayer)) {
          const item = player.currentItem();
          if (item && item.isKindOfClass_(AVPlayerItem)) {
            const asset = item.asset();
            if (asset && asset.isKindOfClass_(AVURLAsset)) {
              return asset.URL().absoluteString();
            }
          }
        }
      }
    }
  } catch (e) {
    log("InstagramVideoDownload: error finding video URL", e);
  }
  return null;
}

function scanForVideos() {
  try {
    const viewsToCheck = [
      ...views(VideoViewClass),
      ...views(VideoPlayerClass),
      ...views(ReelsClass),
      ...views(FeedItemClass)
    ];
    
    for (const view of viewsToCheck) {
      if (view && view.window()) {
        const url = findVideoURL(view);
        if (url && url !== currentVideoURL) {
          currentVideoURL = url;
          currentVideoView = view;
          addLongPressToView(view);
          log("InstagramVideoDownload: found video at", url);
        }
      }
    }
  } catch (e) {
    log("InstagramVideoDownload: scan error", e);
  }
}

const videoPlayerHooks = [
  [VideoPlayerClass, "viewDidAppear:", (self, orig, animated) => {
    orig(animated);
    after(0.5, scanForVideos);
  }],
  [VideoPlayerClass, "viewWillDisappear:", (self, orig, animated) => {
    orig(animated);
    if (currentVideoView) {
      removeLongPressFromView(currentVideoView);
      currentVideoView = null;
      currentVideoURL = null;
    }
  }],
  [ReelsClass, "viewDidAppear:", (self, orig, animated) => {
    orig(animated);
    after(0.5, scanForVideos);
  }],
  [ReelsClass, "viewWillDisappear:", (self, orig, animated) => {
    orig(animated);
    if (currentVideoView) {
      removeLongPressFromView(currentVideoView);
      currentVideoView = null;
      currentVideoURL = null;
    }
  }],
  [FeedItemClass, "prepareForReuse", (self, orig) => {
    orig();
    for (const subview of self.subviews() || []) {
      removeLongPressFromView(subview);
    }
  }]
];

const hooks = [];
for (const [clsName, selector, fn] of videoPlayerHooks) {
  try {
    const clsObj = cls(clsName);
    if (clsObj) {
      hooks.push(hook(clsName, selector, fn));
      log("InstagramVideoDownload: hooked", clsName, selector);
    }
  } catch (e) {
    log("InstagramVideoDownload: hook failed for", clsName, selector, e);
  }
}

every(3, scanForVideos);

function applySettings() {
  if (!pref("enabled")) {
    for (const [view, recognizer] of longPressRecognizers) {
      view.removeGestureRecognizer_(recognizer);
    }
    longPressRecognizers.clear();
  }
}

applySettings();
onPrefs(applySettings);

onSwitch(on => {
  if (!on) {
    for (const [view, recognizer] of longPressRecognizers) {
      view.removeGestureRecognizer_(recognizer);
    }
    longPressRecognizers.clear();
    currentVideoURL = null;
    currentVideoView = null;
  }
  log("InstagramVideoDownload: switched", on ? "on" : "off");
});

log("InstagramVideoDownload: initialized");