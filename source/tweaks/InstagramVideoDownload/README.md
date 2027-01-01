# Instagram Video Download Tweak for Jinsb

Long press on any video in Instagram (Reels, feed posts, stories) to download it to your camera roll.

## Installation

1. Add this tweak to your jinsb source:
   - Copy the `InstagramVideoDownload` folder to your source's `tweaks/` directory
   - Run `tools/make_source.py your_source -o public` to rebuild
   - Refresh sources in the jinsb app

2. In jinsb app:
   - Go to the Apps tab
   - Find Instagram
   - Tap Inject

3. Configure settings in the tweak's preferences:
   - Enable/Disable video download
   - Haptic feedback on download
   - Video quality preference

## Usage

- Open Instagram
- Navigate to any video (Reel, feed post, story)
- Long press on the video (hold for ~0.8 seconds)
- The video will be saved to your camera roll

## Technical Details

The tweak hooks into Instagram's video player classes:
- `IGVideoPlayerViewController` - Main video player
- `IGReelsViewController` - Reels player
- `IGFeedItemCell` - Feed post cells
- `IGVideoView` - Video display view

It uses `AVPlayerLayer` to detect the currently playing video URL and `PHPhotoLibrary` to save to camera roll.

## Customization

If the tweak doesn't work on your Instagram version:
1. Launch jinsb with `inject cmd`
2. Run `enter com.instagram.Instagram`
3. Use `app cls("UIView")._shortMethodDescription()` to find current class names
4. Update the class names in `tweak.js`

## Requirements

- Jinsb installed
- iOS 15+
- Instagram app installed