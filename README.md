# ♻️ Renovate presets

Opinionated and shared [Renovate](https://docs.renovatebot.com) presets for Zerya and friends™.

```json
{
  "extends": ["github>Zerya-Dev/renovate:zerya", "github>Zerya-Dev/renovate:nustack"]
}
```

The core idea behind these configs is that updates are split into two groups. `dependencies` is worth a review: it brings new features that can improve the codebase. `tooling` can be ignored as long as CI is green. That keeps the noise down without merging everything blindly.

## Features

- **One-day cooldown**: a release has to be at least a day old before a PR opens.
- **Security first**: security updates ignore the cooldown and the schedule. Requires Dependabot alerts.
- **Separate majors**: most majors come apart from minor updates, with packages from one monorepo together.
- **pnpm catalogs**: the catalog decides the PR. `test`, `toolchain` and `assets` go to `tooling`, `runtime` and `inlined` to `dependencies`.
- **No automerge**: every PR waits for you, or your agents.
- **Weekly lock file refresh**.

## Presets

Pick a base, then add your stack.

| Preset                      | What it is for                                                                                                                        |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `github>Zerya-Dev/renovate` | Base. PRs open at any time. Docker images and GitHub Actions go to `tooling`.                                                         |
| `:zerya`                    | Base for Zerya repos. PRs open on Saturdays, with a `dependencies` label.                                                             |
| `:js`                       | pnpm. Catalogs decide the PR. Without catalogs, `devDependencies` go to `tooling`.                                                    |
| `:nustack`                  | Nuxt. Same as `:js`, with TypeScript held below 7.                                                                                    |
| `:python`                   | Python. Dev and build tools go to `tooling`. A Python minor gets its own `python` PR.                                                 |
| `:ruby`                     | Ruby. Development and test gems go to `tooling`.                                                                                      |
| `:rust`                     | Rust. Dev and build dependencies go to `tooling`.                                                                                     |
| `:dotnet`                   | .NET. Test and toolchain packages go to `tooling`. ASP.NET Core, EF Core, `Microsoft.Extensions` and `dotnet-ef` update together.     |
| `:library`                  | Published packages, on top of a stack. A PR only when a release falls outside the published range. Peers and engines are not updated. |

## Development

```sh
vp check
vpr validate # checks the presets against Renovate's schema
vp test
```

## License

[MIT](./LICENSE)
