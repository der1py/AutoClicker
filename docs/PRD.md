# AutoClicker — MVP PRD

## Overview

A Chrome extension that helps students notice new live iClicker poll questions by bringing iClicker into focus and playing an audible alert.

## MVP Scope

- Monitor the iClicker Student web app for instructor-led multiple-choice polls with a numbered question image.
- Detect an open poll using its enabled answer controls. Identify each question by its number and image path, with URL query parameters and fragments discarded.
- The captured waiting, results, and quiz screens do not trigger alerts.

## UI

- Minimal extension popup with the title **AutoClicker** and an on/off toggle underneath.
- When enabled in the source configuration, a collapsed **Diagnostics** section shows connection and screen status, the last detection and alert outcomes, and independent sound and tab-switch tests.
- Future branding: crosshair icon. Not required for MVP.

### Colour Scheme

- Primary blue: `#1565C0`
- Dark blue: `#064D9E`
- White: `#FFFFFF`
- Grey: `#64748B`

Use only these four colours. Define them as reusable CSS variables rather than hardcoding hex values throughout the code. Keep the design minimal.

## Core Flow

1. User opens iClicker, joins their class, and enables the extension.
2. Extension monitors the iClicker tab for new questions.
3. When a new question is detected:
   - Switch to the iClicker tab and bring its Chrome window to the foreground.
   - Play a bundled MP3 alert.
4. Continue monitoring for the next question.

## Requirements

- Trigger only once per question.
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

- Pause YouTube playback in other Chrome tabs when a new question is detected.
- Verify detection for other poll types, polls without a question image, and self-paced quizzes before adding support.

## Technical Stack

Chrome 116 or later, Manifest V3, vanilla JavaScript, HTML and CSS. Everything runs locally.
