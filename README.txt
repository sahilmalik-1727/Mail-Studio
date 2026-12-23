MAIL STUDIO
A local, two-account email simulator

OPEN
Extract the ZIP, then double-click Mail-Studio.html. This single file includes
the styles, scripts, icons and demo photos. It works offline in desktop Chrome.
The index.html file runs the same app using the separate source files.
Each path keeps its own local project. To move between them use Project >
Save project file, then Project > Open project file in the other copy.

START A CONVERSATION
1. Clear mail removes all six sample conversations after confirmation.
   It keeps your profiles and screen settings.
2. Click From or To to edit the corresponding account. Enter a display
   name and email address. Upload a photo, drag to position it and zoom
   with the slider, wheel, keyboard or pinch gesture.
3. Set the message date and time, enter a subject and write your message.
   Use the arrows between accounts to change the sender. Insert a photo
   or attach a file using the buttons below the message.
4. Edit signature lets you set text, a portrait and a link label and URL.
   Choose whether to use it for future mail. Each message keeps its own
   signature. Editing a profile changes the name and address throughout
   the project, including earlier messages.
5. Send email or Ctrl+Enter adds the message to both screens. The two
   accounts are the only interactive mailboxes. Forward prepares a copy
   between these accounts. Dates and times are local display values.
   A backdated message appears immediately. It does not schedule a send.

RECIPIENTS, FILES AND LINKS
- Select Cc or Bcc under the account rows to add addresses. Separate
  multiple addresses with commas or semicolons. A display name such as
  Robin Lee <robin@example.com> also works. Use X to clear that field.
  Cc appears in both previews. Bcc only appears in the sending mailbox.
  Expand the arrow next to “to” to show the address list and timestamp.
  These are simulated recipients. The editor and project file contain
  all addresses, including Bcc. Keep the project file private.
- Click Files or drop files onto the writing area. Any file type works
  up to 25 MB per file. Click a file card in either preview to save it.
- Click Link to attach a web or email address with optional display text.
  Click the link label in the editor to change it, or X to remove it.
  In a preview, click the link to see and copy its destination. Links
  stay local. You can also type full web addresses in the message body.
- Forward carries attachments, links and the original Cc line. It omits
  Bcc. New replies start with empty Cc and Bcc lists.

READ AND EDIT
- Both screen headings stay with their original accounts. Each account
  can send and reply. Use the folder selector above each screen or the
  back arrow to browse. Inbox shows received mail. Sent shows outgoing
  mail. A conversation with messages in both directions can appear in both.
- Search looks inside the current folder. Use All mail for a wider search.
  Open a row to read it. Click a sender name to collapse a message, a
  recipient arrow to show details, or Reply to continue as that account.
  The editor Reply shortcut picks the opposite author of the latest email.
  Folder lists sort by the last message's date and time.
- To add an earlier email, right-click any message or use its three-dot
  menu. Choose Insert email before or Insert email after. The editor
  starts with that mailbox as the author. Switch From and To as needed,
  adjust the suggested date and time, and click Insert email. The new
  message appears beside your chosen message in both previews. Placement
  follows the option you picked, even if you change the date or time.
  Existing quoted replies keep their original references.
- Click a subject, message body or date to edit. In the editor, change
  any field and press Save changes. Click the photo to edit the account.
  For a single signature change, select the message and Edit signature.
- Stars, read state, Archive and Trash are independent for each mailbox.
  Open Trash and use Restore to undo a move. A message's three-dot menu
  includes permanent deletion on both sides. The top three-dot menu
  handles the entire conversation. Clear mail clears both sides.
- The smile button adds a reaction. Show quoted text displays up to
  three earlier quotes. All original messages stay in the thread.

OUTPUT
- Phone and Web share the conversation and remember separate sizes.
  Use the expand arrow to see one large preview. Escape closes it.
- Below the previews, choose a preset or enter width and height in pixels
  and click Apply size. Use 1080 x 2204 with Show bar off for the reference
  screen dimensions. The default phone uses 1080 x 2340 including the bar.
  Web starts at 1440 x 900. Screen edges can be up to 8192 pixels, subject
  to a combined limit of 33,554,432 pixels.
- Live clock uses the computer clock. Turn it off to enter a fixed time.
  The clock, camera cutout, Wi-Fi, signal and battery are simulated.
- Save screenshot saves one visible screen at its exact pixel size and
  current scroll position. The adjacent arrow opens the full-conversation
  or full-mailbox PNG option. Expand the sections you want included first.
  Full exports grow vertically as needed. Very large PNGs may exceed the
  browser canvas limit. Reduce the width or save individual visible screens.

BATTERY PERCENTAGE
Click the battery on either phone or scroll to Battery percentage below
the previews. Type a number from 0 to 100, use the slider or press − and +.
Both phones and their PNGs update immediately. Your choice is saved with
the project. Auto drain is optional. It starts at 67% and drops one point
every five minutes until 54%. Any manual change turns it off.

PUBLISHING
Upload the contents of the extracted folder together, including index.html,
js, css and assets. Alternatively, use just the standalone HTML as your
web page. Both versions include the editable battery and footer. If you
are replacing an existing site, save a project backup first. Settings
and conversations are stored per browser and page address.
In Mail Studio, switch to Phone and enable Show bar to see the battery.

PROJECTS AND PRIVACY
Mail Studio is a prototype. It does not connect to Gmail, deliver email,
authenticate accounts, make calls or use a cloud service. Security and
link details are local previews. Chat and Meet are decorative navigation.
Demo accounts are fictional. The photos are generated sample assets.
Use only files you trust. Attachments are stored in the local project,
up to 25 MB per file. A project backup includes both accounts, signatures,
messages, photos, file contents and device settings. Store it privately.

Saved locally indicates a browser save of committed changes. Drafts are
temporary for the current page. Send or save edits before leaving the page.
Use Project > Save project file for a portable JSON backup, especially
before clearing browser storage, moving the HTML file or switching devices.
Use Project > Open project file to restore. No installation is required.

SOURCE
index.html          Source entry point
css/                Editor, phone, web, status, conversation and crop styles
js/                 Vanilla JavaScript, including storage and PNG rendering
assets/             Original demo images, icon license and offline data
tools/embed.cjs     Regenerates assets/embedded.js using Node.js
tools/build.cjs     Regenerates the single-file Mail-Studio.html from source

To rebuild after changing source files, run node tools/build.cjs inside
this folder. Only built-in Node.js modules are required for the rebuild.
No Node.js installation is needed to use the packaged app.
