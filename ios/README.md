# Master Vision for iPhone · #58–60

For the separate, opt-in automatic upload feature, see [Apple Health sync](SYNC.md). The local preview and XML instructions below describe manual use only.

This SwiftUI companion targets iOS 17 and later. It reads steps, active energy and walking/running distance for one local calendar day. Connect Apple Health requests read access only. Refresh repeats the query. A dash means no readable data. It does not identify a denied permission.

## Health authorization

The switches choose the categories this session may request, query and export. The three daily quantities start selected. Workouts starts off. These switches and do not change iOS settings. No data is requested on launch. Tap Connect Apple Health to begin. The app checks whether HealthKit needs to show its permissions sheet. A completed request does not establish which categories can be read. Empty results and denied reads can look identical, as described in [Apple’s authorization documentation](https://developer.apple.com/documentation/healthkit/hkhealthstore/authorizationstatus(for:)).

Changing a switch clears the current readings and requires a new connection. Disconnect this session clears in-memory readings without changing permissions in Health. To revoke access, use Health → profile → Apps under Privacy → Master Vision. Previously saved XML and imported dashboard records are separate copies.

On backgrounding, the app clears readings and invalidates in-flight results. Returning to a previously connected session reloads the selected day without requesting additional permissions. Restarting the app requires another tap on Connect.

## Run on a device

1. Install full Xcode with the iOS SDK and open MasterVision.xcodeproj. Select the MasterVision scheme.
2. Under Signing & Capabilities choose your Apple development team, set a unique bundle ID if needed and verify the HealthKit capability is present. The project includes the read usage description and entitlement. No credentials are bundled.
3. Choose a paired iPhone, build and run. There is no backend configuration for the native target.

For an unsigned build check from ios with full Xcode installed, run the following command.

    xcodebuild -project MasterVision.xcodeproj -scheme MasterVision -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build

## Apple Fitness workouts (#60)

Enable Workouts, tap Connect Apple Health and choose access in the system sheet. Select the day the workout started. The app reads HealthKit workout sessions, including sessions from other producers. Check the source on each workout card. Only sessions starting on the selected day are included. A workout-only selection supports preview and export without step counts or daily totals.

Export includes source, activity type, start, end and active duration. Active energy and walking/running distance are included when selected and present in workout statistics. GPS, individual heart-rate readings and device IDs stay out of the file. Unmapped activity types use Activity followed by their HealthKit numeric code. This is a manual transfer. There is no background sync.

## Transfer

Save this day as XML opens the system file picker. The file holds individual readings, timestamps, offsets and producer names in plain text. Select On My iPhone for local storage. Cloud or shared destinations can disclose these readings. Delete unwanted exports through Files. The manual XML preview does not require cloud sign-in.

In the #57 dashboard build, open Habits & Wellness and select the XML. Check the local preview before choosing an upload. Saving requires the #56 and #60 database migrations and a signed-in account. Original samples can overlap across devices. HealthKit totals and sums of exported samples can differ. Dates use the phone's current time zone and sample start date. No routes, heart rate or sleep data are requested.

## Validation

Run sh Tests/check.sh on macOS. This runs the simulated authorization and session tests, checks syntax, project and entitlement files, compiles the Foundation exporter and uses synthetic samples. In the original repository it also checks the #57 parser with Node 22.18+ and installed dependencies. The standalone ZIP skips the dashboard test.

Before distribution, test on an iPhone with a test account.

- Verify no prompt appears until Connect Apple Health is tapped. Try full, partial and declined access. Confirm no write permissions are requested.
- Choose only steps. Confirm the first request, displayed metrics and exported XML exclude energy and distance. Then enable distance and reconnect. Verify a refresh does not trigger a new request.
- Disconnect and verify readings and export disappear. Reconnect, revoke access in Health and confirm stale readings do not return.
- Enable only Workouts. Compare a day with a paused workout against Fitness, verify the exported duration excludes pauses, and confirm no energy or distance attributes appear. Repeat with those options enabled. Check a day without workouts and test revoked access.
- Compare a populated day against Health. Check an empty day, date changes, refresh and returning after changing permissions.
- Cancel an export, then save one locally. Verify readable data only and preview in the dashboard. Avoid uploading real records during testing.
- Check VoiceOver, large text, dark mode and app-switcher privacy. Add release artwork and validate signing before distribution.

The development environment had Command Line Tools only. The iOS target has not been compiled, signed or run on a phone.
