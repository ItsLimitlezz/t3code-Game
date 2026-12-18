<p align="center">
  <a href="https://t3.codes">
    <img src="./assets/prod/t3-black-web-icon-192x192.png" width="80" height="80" alt="T3 Code logo" />
  </a>
</p>

<h1 align="center">T3 Code for handhelds</h1>

<p align="center">An unofficial build of T3 Code made for the ROG Ally and the Steam Deck.</p>

<p align="center">
  <a href="https://github.com/ItsLimitlezz/t3code-Game/releases/latest"><strong>Download</strong></a> ·
  <a href="./docs/user/handheld.md">Handheld guide</a> ·
  <a href="https://github.com/pingdotgg/t3code">Original T3 Code</a>
</p>

<p align="center">
  <a href="https://github.com/ItsLimitlezz/t3code-Game/releases/latest">
    <img src="./.github/readme/handheld.webp" width="100%" alt="T3 Code on a ROG Ally: thread tabs along the top, a finished agent reply, and controller hints along the bottom" />
  </a>
</p>

<p align="center">
  <img src="./.github/readme/steam-deck.webp" width="100%" alt="T3 Code on a Steam Deck: the threads board sorted into needs you, working, and done" />
</p>

## What this is

This is a fork of [T3 Code](https://github.com/pingdotgg/t3code) that turns it into an app you can hold. It fills the screen, and the controller does everything: no keyboard or mouse needed.

The main idea is a remote control. Your agents keep running on your desktop or a server, and you check in on them from the couch. Sign in to your T3 account and the threads from all your computers show up on the handheld. You can still run agents on the handheld itself if you want.

- **Hold the right trigger to talk.** Speak your prompt and let go. You can review the draft before it sends.
- **Bumpers switch threads.** Tabs along the top show which ones need you.
- **A board of every thread.** Press View to see what needs you, what is working, and what is done.
- **An action wheel.** Hold the left trigger for changes, the terminal, the browser, files, commits, and the model picker.
- **Safe approvals.** Hold A to approve a command, so a stray press can't do it.
- **A hint bar.** The bottom of the screen always shows what each button does right now.
- **Two text sizes.** Compact fits more on the Ally's 1080p screen. The Steam Deck uses Large.
- **Updates itself.** New versions come from this repo's releases.

See the [handheld guide](./docs/user/handheld.md) for setup and every control.

**Status:** The Windows installer for the ROG Ally is on the [Releases](https://github.com/ItsLimitlezz/t3code-Game/releases/latest) page. A Steam Deck build (AppImage) is coming next. The original T3 Code team doesn't support this build, so please report problems here, not to them.

## About T3 Code

T3 Code runs the coding agents on your machine and gives them one fast interface. Start a thread at your desk, then approve the next step from your phone.

It works with Claude Code, Codex, OpenCode, Grok Build, Antigravity, Kiro, Pi, Muse Code, fx, and any [ACP](./docs/user/providers-acp.md) agent. If an agent is set up on your computer, T3 Code can control it.

## What you get

- **Your subscriptions.** T3 Code does not resell tokens. It drives the agents you are already signed in to.
- **Every agent in one place.** Change models in the middle of a thread. Let Claude hand a task to Codex.
- **Desktop, web, and phone.** One server, and every client shows the same threads. There are apps for iOS and Android.
- **Remote ready.** Run agents on any machine. Connect over your local network, Tailscale, or [T3 Connect](./docs/user/remote-access.md).
- **Git built in.** Each thread can work in its own worktree. Review the diff, then commit, push, and open a pull request with one button.
- **Fast.** Performance is a feature here. We measure it, and we treat a dropped frame as a bug.
- **Open.** Source code is MIT licensed. If you don't like something, fork it under your own branding (see [Trademarks and forks](#trademarks-and-forks)).

## Install

### Desktop app

[Download T3 Code](https://t3.codes/download) for macOS, Windows, or Linux. You can also use a package manager:

| Platform       | Command                                                              |
| -------------- | -------------------------------------------------------------------- |
| macOS          | `brew install --cask t3-code`                                        |
| Windows        | `winget install T3Tools.T3Code` or `scoop install extras/t3code`     |
| Arch Linux     | `yay -S t3code-bin`                                                  |
| Nix            | `nix profile add github:NixOS/nixpkgs/nixos-unstable#t3code`         |
| Debian, Ubuntu | `.deb` from [Releases](https://github.com/pingdotgg/t3code/releases) |

If you haven't added the Extras bucket, run `scoop bucket add extras` before installing with Scoop.

### Command line

This installs the `t3` command. Run `t3` to start the server and open the web app.

```bash
curl -fsSL https://t3.codes/install.sh | sh
```

On Windows, in PowerShell:

```powershell
irm https://t3.codes/install.ps1 | iex
```

To try it once without an install, run `npx t3@latest`.

### Phone

Get the app from the [App Store](https://apps.apple.com/us/app/t3-code-remote-claude-more/id6787819824) or [Google Play](https://play.google.com/store/apps/details?id=com.t3tools.t3code). Then follow [remote access](./docs/user/remote-access.md) to connect it to your computer.

### Sign in to an agent

T3 Code needs one agent that is installed and signed in. For example, install [Claude Code](https://claude.com/product/claude-code) and run `claude auth login`, or install [Codex CLI](https://developers.openai.com/codex/cli) and run `codex login`.

[Provider setup](./docs/user/install.md#providers) has the steps for each agent. [Install T3 Code](./docs/user/install.md) covers nightly builds, AppImage, WSL, and NixOS.

## "Wait, what are you selling me?"

Nothing. We built T3 Code because we wanted the best possible development experience with agents. We were inspired by existing solutions like the Codex desktop app, Conductor, Claude Desktop and Cursor Glass, but none met our bar.

We wanted something performant, remote-ready, and truly open. If we ever go the wrong direction, we want you to have everything you need to fork the source code and build the tool that you want, under your own name and branding.

## Documentation

- [Install and first run](./docs/user/install.md)
- [Remote access from a phone or another machine](./docs/user/remote-access.md)
- [Permission modes](./docs/user/permission-modes.md)
- [Source control](./docs/user/source-control.md)
- [Connect outside agents over MCP](./docs/user/outside-agents.md)
- [FAQ](./docs/user/faq.md)

[All docs](./docs/README.md) has the full list.

## Development environment

These rules apply to this fork's dev machine and builds. The [development runbook](./docs/operations/00_development.md) covers everything else. Coding agents get the same rules from [AGENTS.md](./AGENTS.md#development-environment).

### The dev machine has no AVX2

The dev VM runs on 2012-era Intel Xeons (E5-2690, Sandy Bridge). They support AVX but **not AVX2**. Prebuilt binaries that need AVX2 crash there with exit code 132 (`SIGILL`, illegal instruction). The published formatter (Oxfmt), linter (Oxlint, plus the patched copy in `@effect/tsgo`), and the parser Knip uses all do this.

We build them from source for generic x86-64 and use the native result:

```bash
. ~/.local/share/t3code-dev/env.sh   # dev VM only: Node, pnpm, vp, and Rust
vp run oxc:build                     # once, and again after any of them is upgraded
```

- Run both from the repository root. Anywhere else, this needs [Vite+](https://viteplus.dev/guide/), [Rust](https://rustup.rs) (`cargo`), and a C compiler. The builds are cached in `~/.cache/t3code-baseline-oxc`, outside the repository.
- Every `vp i` puts the cached builds back in place, so a fresh install does not bring the AVX2 versions back. `vp fmt`, `vp run check`, `vp run knip:check`, and the commit hook all use them. If an upgrade has no cached build yet, the install tells you to run the command again.
- Machines with AVX2, macOS, and Windows skip all of this.
- Do not run tools under CPU emulation such as QEMU. It works, but it is very slow and uses all of the CPU.
- If another tool exits with code 132, assume it needs AVX2. Look for a "baseline" or non-AVX2 build, or build it from source.
- The type checker runs natively and needs no workaround.

### The Windows installer is built on GitHub Actions

The dev machine is Linux, so do not build the Windows installer there. The [Windows installer workflow](./.github/workflows/windows-installer.yml) builds it on a Windows runner, which is free because this repository is public.

| To get                   | Do this                                                                                        | Where it ends up                                |
| ------------------------ | ---------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| A test build of a branch | `gh workflow run windows-installer.yml --ref <branch>`                                         | The run's `windows-installer` artifact          |
| A release                | Push a version tag, such as `git tag v0.1.16-handheld.1 && git push origin v0.1.16-handheld.1` | The same artifact, and the tag's GitHub release |

Installed apps update themselves from this repository's latest release. They check every hour, download it in the background, and then show **Restart to update**. Artifacts never reach them.

Name a release `v<version>-handheld.<number>`:

- `<version>` is the one in `apps/desktop/package.json`, which is the upstream release this fork is based on. Other computers compare it with their own, so a version upstream never published would make the app ask them to install something that does not exist.
- `<number>` goes up by one for each release, and starts at 1 again when `<version>` changes. The app ignores a release with a lower version than its own.

Normal pushes do not build it. GitHub only offers the manual run once the workflow file is on the default branch. The installer is unsigned, so Windows SmartScreen warns before it runs.

## Contributing

We have limited review capacity. Small, focused fixes are the most likely to be merged. Features need an approved discussion first.

- Read [CONTRIBUTING.md](./CONTRIBUTING.md) before you report a bug or open a pull request.
- Put feature requests in [Ideas](https://github.com/pingdotgg/t3code/discussions/categories/ideas).
- Build from source with the [development runbook](./docs/operations/00_development.md#first-checkout). The [architecture overview](./docs/internals/01_architecture.md) explains how it works.
- Get help in [Discord](https://discord.gg/jn4EGJjrvv).

## License

The source code in this repository is licensed under the [MIT License](./LICENSE).

## Trademarks and forks

The MIT license applies **only to the source code**. It does not grant any rights to T3 Tools, Inc.'s trademarks, branding, or trade dress, including the **T3 Code** name, wordmark, logos, and application icons.

If you fork, redistribute, or build on T3 Code's source code:

- **Use your own branding.** Replace the T3 Code name, wordmark, logos, and application icons in any public fork, redistributed build, website, package, or app store listing.
- **Be explicitly clear that your project is unofficial.** Do not use the T3 Code name, wordmark, logo, or branding in your own projects without making it unmistakably clear that your project is unofficial and not affiliated with or endorsed by T3 Tools, Inc.

Using our name, wordmark, logo, or branding in a way that suggests official status or affiliation is trademark infringement and unlawful. **Any project indicating or implying that it is an official version of T3 Code when it is not will be pursued to the full extent of the law.**

See [TRADEMARK.md](./TRADEMARK.md) for the full trademark and branding policy.
