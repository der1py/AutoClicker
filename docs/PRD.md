# AutoClicker — MVP PRD

## Overview

A Chrome extension that helps students notice new live iClicker poll questions and quizzes by bringing iClicker into focus and playing an audible alert.

## MVP Scope

- Monitor the iClicker Student web app for Multiple Choice, Multiple Answer, Short Answer, and Target polls, and for the appearance of an in-class quiz.
- Detect open polls using the response control for each format. Use the question number and HTTPS image path for deduplication when available, discarding URL query parameters and fragments. Otherwise track the open question in the current tab.
- Identify an active quiz from its question header and track the quiz visit in the current tab. Waiting, results, and ended quiz screens are inactive.

## UI

- The extension popup shows **AutoClicker** and a **Poll and quiz alerts** toggle. When alerts are on and the monitor is connected, the status line shows **Listening for activities** when it recognizes an in-class screen and **iClicker detected — join your class** otherwise. If the monitor cannot connect, the popup shows **Disconnected** with a recovery action.
- The popup gear opens a full-page Settings tab. General settings independently control tab switching and alarm playback. Both default to on. The alarm volume ranges from 0% to 200%, defaulting to the original alarm level at 100%. Settings persist locally.
- Development builds can enable diagnostics from the source configuration.
- Future branding: crosshair icon. Not required for MVP.

### Colour Scheme

- Primary blue: `#1565C0`
- Dark blue: `#064D9E`
- White: `#FFFFFF`
- Grey: `#64748B`

Use only these four colours. Define them as reusable CSS variables rather than hardcoding hex values throughout the code. Keep the design minimal.

## Core Flow

1. User opens iClicker, joins their class, and enables the extension.
2. Extension monitors the iClicker tab for open poll questions and quizzes.
3. When a new poll question or quiz is detected, the extension takes the enabled alert actions.
   - Switch to the iClicker tab and bring its Chrome window to the foreground.
   - Play a bundled MP3 alert.
4. Continue monitoring for the next poll question or quiz.

## Requirements

- Trigger once per new poll question and once per quiz visit. Quiz navigation does not trigger additional alerts.
- Attempt to bring Chrome into focus even when another application is active.
- Audio must still play if switching tabs or focusing the window fails.
- Disabling the extension stops all monitoring and alerts.
- The extension starts off on first install. On/off state persists across browser restarts.
- When enabled during an open question, alert if that question has not already triggered an alert.

## Constraints

- iClicker must remain open.
- Foreground window activation is subject to OS restrictions.
- No automatic answering or attendance automation.

## Post-MVP

- Add product analytics before publishing to the Chrome Web Store. See [Product analytics](#product-analytics) and the [roadmap](ROADMAP.md).
- Add settings as controls are needed.
- Pause YouTube playback in other Chrome tabs when a new question is detected.

## Product analytics

Measure adoption, engagement, retention and product impact.

| Metric | Definition |
| --- | --- |
| Unique installations | Distinct installations registered for analytics. |
| DAU and WAU | Distinct installations that opened the popup or monitored an iClicker session with alerts enabled during the day or week. Count each installation once in combined metrics. Track popup and monitoring activity separately as well. |
| Weekly retention | Percentage of installations first active in a given week that are active again in each subsequent week. |
| Activities detected | Total new poll questions and quiz visits detected after existing alert deduplication. |

Analytics are enabled by default and can be turned off at any time in Settings > Privacy. Disclose the collection prominently on the download page, in the Chrome Web Store listing and in the privacy policy. Analytics operate independently of detection and alerts.

## Technical Stack

Chrome 116 or later, Manifest V3, vanilla JavaScript, HTML and CSS. Detection and alerting run locally. Product analytics use PostHog.
