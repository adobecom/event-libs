# RSVP Button Authoring Guidelines

## Overview

RSVP buttons in the event-libs system are automatically processed and enhanced by the `decorateEvent` function. These buttons provide dynamic registration functionality with multiple states based on user authentication, event capacity, and registration status.

## Required Metadata

Before creating RSVP buttons, ensure the following metadata is set in your page's `<head>` section:

### Essential Metadata
```html
<meta name="event-id" content="your-event-id-here">
```

### Optional Metadata
```html
<!-- Enable waitlisting when event is full -->
<meta name="allow-wait-listing" content="true">

<!-- Allow guest users to register without signing in -->
<meta name="allow-guest-registration" content="true">
```

## Supported RSVP Button Types

### 1. Standard RSVP Form Button
**Hash Pattern:** `#rsvp-form`

**HTML Structure:**
```html
<a href="#rsvp-form">Register Now</a>
```

**Features:**
- Full registration functionality
- Dynamic state management
- User authentication handling
- Event capacity checking
- Waitlist support

### 2. Webinar Marketo Form Button
**Hash Pattern:** `#webinar-marketo-form`

**HTML Structure:**
```html
<a href="#webinar-marketo-form">Join Webinar</a>
```

**Features:**
- Simplified webinar registration
- Marketo form integration
- Basic registered state handling

## Button States and Behavior

The system automatically manages the following button states:

### 1. Loading State
- **Trigger:** Initial page load
- **Text:** Retrieved from dictionary (`rsvp-loading-cta-text`)
- **Appearance:** Disabled with loading text
- **Accessibility:** `tabindex="-1"`

### 2. Default State
- **Trigger:** Event has capacity and user not registered
- **Text:** Original button text
- **Appearance:** Enabled, clickable
- **Accessibility:** `tabindex="0"`

### 3. Registered State
- **Trigger:** User is already registered
- **Text:** Retrieved from dictionary (`registered-cta-text`)
- **Appearance:** Enabled with check icon
- **Accessibility:** `tabindex="0"`

### 4. Waitlisted State
- **Trigger:** User is on waitlist
- **Text:** Retrieved from dictionary (`waitlisted-cta-text`)
- **Appearance:** Enabled with check icon
- **Accessibility:** `tabindex="0"`

### 5. To Waitlist State
- **Trigger:** Event is full but waitlisting is enabled
- **Text:** Retrieved from dictionary (`waitlist-cta-text`)
- **Appearance:** Enabled, no icon
- **Accessibility:** `tabindex="0"`

### 6. Event Closed State
- **Trigger:** The selected registration path is full and waitlisting is disabled
- **Text:** Retrieved from dictionary (`event-full-cta-text`)
- **Appearance:** Disabled
- **Accessibility:** `tabindex="-1"`

### 7. Registration Closed State
- **Trigger:** An explicit manual closure disables all RSVP buttons, including notification-pill links to `#rsvp-form`. A campaign link can also have its own closed status without closing other paths.
- **Text:** Retrieved from dictionary (`registration-closed-cta-text`); defaults to “Registration is closed”
- **Appearance:** Disabled
- **Accessibility:** `aria-disabled="true"` and `tabindex="-1"`

The standard RSVP path uses `registrationDetails.status` from the event response (or
`base.status` from a supplied registration summary). `closed` on the base path can
mean full without a waitlist; it does not close a campaign link. A supplied summary
can provide the matching campaign's own status. Without it, existing event and
campaign capacity checks still apply. The page does not request the permissioned
summary endpoint. Event-wide closure requires
`registrationDetails.settings.access.closeRegistration` or the supplied summary's
`closeRegistration` to be explicitly `true`.

## Text Configuration

Button text is managed through the dictionary system. The following keys are used:

- `rsvp-loading-cta-text` - Loading state text
- `registered-cta-text` - Already registered text
- `waitlisted-cta-text` - On waitlist text
- `waitlist-cta-text` - Join waitlist text
- `event-full-cta-text` - Event full text
- `registration-closed-cta-text` - Registration is closed text

### Form error messages (RSVP form submit)

The message shown on a failed submission is driven by the backend's actual error, not
guessed from other event/campaign data. The following keys are used:

- `event-full-error-msg` - Shown on a `400` only when the backend confirms the **event** is
  full (`"Event is full"`) and waitlisting is allowed
- `event-full-no-waitlist-error-msg` - Same, but waitlisting is disabled
- `campaign-full-error-msg` - Shown on a `409` only when the backend confirms the
  **campaign** (URL param `?campaign=...`) is full (`"Campaign is full"`) and waitlisting
  is allowed
- `campaign-full-no-waitlist-error-msg` - Same, but waitlisting is disabled
- `rsvp-token-invalid-cta-text` - Reused for a `400` auth/token-identity mismatch, and for
  a `401`/`404`/`410` while an RSVP token is active
- `rsvp-invalid-submission-error-msg` - Any other `400` (a schema-validation failure, an
  invalid or missing custom RSVP field, a duplicate external ID, etc.) — a real submission
  problem, never shown as a capacity message
- `rsvp-error-msg` - Generic fallback for any other failure status

Note that a full campaign is reported by the backend as a `409`, not a `400` — despite the
key names starting with "campaign-full", these are only ever selected on a `409`.

## User Authentication Handling

### Guest Users
- If `allow-guest-registration` is `true`: Guest users can register directly
- If `allow-guest-registration` is `false`: Guest users are prompted to sign in

### Authenticated Users
- Users with valid Adobe accounts can register directly
- Registration status is tracked and displayed

## Advanced Features

### Custom Button Text with Fallback
You can provide custom text with a fallback using the pipe (`|`) separator:

```html
<a href="#rsvp-form">Custom Text|Fallback Text</a>
```

The system will use the text before the pipe as the original text, and the text after the pipe as a fallback.

### Analytics Integration
All RSVP buttons automatically include analytics tracking via the `daa-ll` attribute, which is updated based on the current button state.

## Best Practices

### 1. Button Placement
- Place RSVP buttons prominently on the page
- Ensure they're visible above the fold when possible
- Use clear, action-oriented text

### 2. Accessibility
- The system automatically handles `tabindex` attributes
- Ensure sufficient color contrast for disabled states
- Test with screen readers

### 3. Error Handling
- The system gracefully handles missing metadata
- Failed API calls don't break the page
- Users see appropriate fallback states

### 4. Performance
- Buttons are processed asynchronously
- No blocking operations during page load
- Efficient state management with event subscriptions

## Common Issues and Solutions

### Button Not Working
1. Verify `event-id` metadata is present
2. Check that the hash pattern matches exactly (`#rsvp-form` or `#webinar-marketo-form`)
3. Ensure the link has `href` attribute with the correct hash

### Wrong Button State
1. Check event capacity settings
2. Verify user authentication status
3. Confirm waitlist configuration

### Missing Text
1. Ensure dictionary keys are properly configured
2. Check for typos in dictionary key names
3. Verify dictionary initialization

## Example Implementation

```html
<!DOCTYPE html>
<html>
<head>
    <meta name="event-id" content="example-event-123">
    <meta name="allow-wait-listing" content="true">
    <meta name="allow-guest-registration" content="true">
</head>
<body>
    <!-- Standard RSVP button -->
    <a href="#rsvp-form" class="button primary">Register for Event</a>
    
    <!-- Webinar button -->
    <a href="#webinar-marketo-form" class="button secondary">Join Webinar</a>
    
    <!-- Custom text with fallback -->
    <a href="#rsvp-form" class="button">Secure Your Spot|Register Now</a>
</body>
</html>
```

## Technical Notes

- RSVP buttons are processed by the `processLinks` function within `decorateEvent`
- State management uses the BlockMediator for real-time updates
- Event capacity is checked via the ESP (Event Service Platform) API
- User profiles are managed through Adobe IMS integration
- All button states are reactive and update automatically based on user actions and event changes
