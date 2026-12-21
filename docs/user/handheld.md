# Steam Deck and ROG Ally

T3 Code fills the screen and works with a controller, so you can run agents from a handheld without a keyboard. The bar at the bottom always shows what each button does right now. Touch, mouse, and keyboard keep working.

Prefer the thread sidebar? Switch **Settings → Appearance → Handheld → Layout** to **Desktop**. Each device remembers its own choice.

## Set up your device

The controller has to reach T3 Code as a gamepad, not as a mouse and keyboard.

- **Steam Deck**: In Desktop Mode, [install T3 Code](./install.md), then add it to Steam with **Add a Non-Steam Game**. Start it from Gaming Mode with a **Gamepad** controller layout. Press **Steam + X** for the on-screen keyboard.
- **ROG Ally**: Install the Windows app. In Command Center, set the control mode to **Gamepad**. In any other mode, the buttons type keys, open the Windows keyboard, and are not seen as a controller. The bar at the bottom says when no controller is found. To type with the on-screen keyboard, tap a text box.
- **In a browser**: Open T3 Code and press any button so the browser notices the controller.

Set up [voice input](./voice-input.md) before your first recording. Without it, the right trigger can't record.

## Control your other computers

Your agents can run on your main computer while you drive them from the handheld.

1. On the computer, open **Settings → Sharing & access**, sign in, and turn on **T3 Connect**.
2. On the handheld, open **Settings → Environments** and sign in to the same account.

Your computers appear by themselves, and their threads join the ones on your handheld. Each computer has to stay awake with T3 Code running. To connect without an account, see [Remote access](./remote-access.md#pair-over-a-lan-or-private-network). You can also run agents on the handheld itself.

## Talk to your agent

Hold the right trigger, speak, and let go. You feel a light rumble when the microphone opens and closes.

**When you let go of the talk trigger** in **Settings → Appearance → Handheld** decides what happens next:

- **Show the draft** (default): Your words land in the composer. Press **X** to send them, or hold the trigger again to say more. Press **B** while talking to throw the recording away.
- **Send right away**: Your words are sent as soon as you let go. Press **B** while talking to keep them as a draft instead.

## Controls

| Button            | In a thread                                                                |
| ----------------- | -------------------------------------------------------------------------- |
| Right trigger     | Hold to talk                                                               |
| Left trigger      | Hold for the action wheel, point, then let go                              |
| Left/right bumper | Previous or next thread                                                    |
| D-pad, **A**      | Move around the screen and select                                          |
| **X**             | Send the draft                                                             |
| **B**             | Go back; hold to clear the draft                                           |
| **Y**             | New thread                                                                 |
| Right stick       | Scroll, or aim the action wheel; press to switch between large and compact |
| Left stick        | Aim the action wheel; press to switch full screen                          |
| View              | All threads: needs you, working, and done                                  |
| Menu              | Command palette                                                            |

The action wheel opens changes, the terminal, the browser, files, the commit dialog, the model picker, and your usage (tokens, cost, and limits). It can also stop the agent or start a thread.

**Pull requests**: Press **View**, then **RB** to see the open pull requests across your projects. Press **A** on one to open it with its details, or **LB** to go back to your threads. To hide pull requests from a repository that isn't yours, press its button above the list; press it again to show them.

**Usage**: On the Usage page, **LB** and **RB** switch between cost, tokens, and limits.

**Approvals**: Hold **A** to approve or **Y** to always allow. Press **B** to decline. Approving takes a hold so a stray press can't do it.

**Changes**: Move between changes with the D-pad and between files with the bumpers. Hold the right trigger to comment on the selected change by voice, and press **X** to commit.

## Text size and button colors

Under **Settings → Appearance → Handheld**:

- **Handheld text size**: **Compact** fits about a quarter more on a 1080p screen such as the ROG Ally's. The Steam Deck always uses **Large**.
- **Colored buttons**: Shows **A**, **B**, **X**, and **Y** in green, red, blue, and yellow.

## Updates

T3 Code downloads new versions by itself. When one is ready, **Restart to update** appears at the top of the screen. Tap it, or press **View** and select it with the D-pad. To look for a new version yourself, press **Menu** and choose **Check for updates** at the bottom.
