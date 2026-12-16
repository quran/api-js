# Contributing

## Questions

If you have questions about implementation details, help or support, then please use our dedicated community forum at [GitHub Discussions](https://github.com/quran/api-js/discussions) **PLEASE NOTE:** If you choose to instead open an issue for your question, your issue will be immediately closed and redirected to the forum.

## Reporting Issues

If you have found what you think is a bug, please [file an issue](https://github.com/quran/api-js/issues/new). **PLEASE NOTE:** Issues that are identified as implementation questions or non-issues will be immediately closed and redirected to [GitHub Discussions](https://github.com/quran/api-js/discussions)

## Suggesting new features

If you are here to suggest a feature, first create an issue if it does not already exist. From there, we will discuss use-cases for the feature and then finally discuss how it could be implemented.

## Development

If you have been assigned to fix an issue or develop a new feature, please follow these steps to get started:

- Fork this repository
- Use Node.js 22.12 or later (see `.nvmrc`; CI runs Node 24) and pnpm. The pnpm version is pinned in the `packageManager` field of `package.json`, and both pnpm and Corepack switch to it automatically.
- Install dependencies by running `$ pnpm install`
- Rebuild the package as you edit by running `$ pnpm dev`
- Implement your changes in `packages/api/src/` and add tests in `packages/api/test/`
- Before you open a pull request, run `$ pnpm lint`, `$ pnpm typecheck`, `$ pnpm test`, `$ pnpm build` and `$ pnpm --filter @quranjs/api check:operation-catalogs`. CI runs these too.
- If your change affects the published package, add a changeset by running `$ pnpm changeset` (see [Releases](#releases))
- To try your local build in another project, run `$ pnpm build`, then link `packages/api` into that project, for example with `$ pnpm link <path-to-api-js>/packages/api`
- Maintainers with the API services running locally can smoke-test a build with `$ pnpm --filter @quranjs/api smoke:local:server` (needs `CLIENT_ID` and `CLIENT_SECRET`) or `smoke:local:public` (needs `CLIENT_ID` and `QF_USER_ACCESS_TOKEN`). The scripts in `packages/api/test/smoke/` show the local service URLs they use.
- Document your changes in the appropriate doc page, if needed. The SDK documentation lives in [quran/qf-api-docs](https://github.com/quran/qf-api-docs).
- Git stage your required changes and commit (see below commit guidelines)
- Submit PR for review

## Commit message conventions

`quran/api-js` is using [Angular Commit Message Conventions](https://github.com/angular/angular.js/blob/master/DEVELOPERS.md#-git-commit-guidelines).

We have very precise rules over how our git commit messages can be formatted. This leads to **more readable messages** that are easy to follow when looking through the **project history**.

### Commit Message Format

Each commit message consists of a **header**, a **body** and a **footer**. The header has a special
format that includes a **type**, a **scope** and a **subject**:

```
<type>(<scope>): <subject>
<BLANK LINE>
<body>
<BLANK LINE>
<footer>
```

The **header** is mandatory and the **scope** of the header is optional.

Any line of the commit message cannot be longer than 100 characters! This allows the message to be easier to read on GitHub as well as in various git tools.

### Type

Must be one of the following:

- **feat**: A new feature
- **fix**: A bug fix
- **docs**: Documentation only changes
- **style**: Changes that do not affect the meaning of the code (white-space, formatting, missing
  semi-colons, etc)
- **refactor**: A code change that neither fixes a bug nor adds a feature
- **perf**: A code change that improves performance
- **test**: Adding missing or correcting existing tests
- **chore**: Changes to the build process or auxiliary tools and libraries such as documentation
  generation

### Scope

The scope could be anything specifying place of the commit change. For example `sdk`, `utils` etc...

You can use `*` when the change affects more than a single scope.

### Subject

The subject contains succinct description of the change:

- use the imperative, present tense: "change" not "changed" nor "changes"
- don't capitalize first letter
- no dot (.) at the end

### Body

Just as in the **subject**, use the imperative, present tense: "change" not "changed" nor "changes". The body should include the motivation for the change and contrast this with previous behavior.

### Footer

The footer should contain any information about **Breaking Changes** and is also the place to [reference GitHub issues that this commit closes](https://help.github.com/en/github/managing-your-work-on-github/linking-a-pull-request-to-an-issue).

**Breaking Changes** should start with the word `BREAKING CHANGE:` with a space or two newlines. The rest of the commit message is then used for this.

### Example

Here is how the commit type usually maps to the bump type of the change's [changeset](#releases):

| Commit message                                                                                                                                                                                   | Changeset bump |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------- |
| `fix(pencil): stop graphite breaking when too much pressure applied`                                                                                                                             | `patch`        |
| `feat(pencil): add 'graphiteWidth' option`                                                                                                                                                       | `minor`        |
| `perf(pencil): remove graphiteWidth option`<br><br>`BREAKING CHANGE: The graphiteWidth option has been removed.`<br>`The default graphite width of 10mm is always used for performance reasons.` | `major`        |

### Revert

If the commit reverts a previous commit, it should begin with `revert:`, followed by the header of the reverted commit. In the body it should say: `This reverts commit <hash>.`, where the hash is the SHA of the commit being reverted.

## Pull requests

Maintainers merge pull requests by squashing all commits and editing the commit message if necessary using the GitHub user interface.

Use an appropriate commit type. Be especially careful with breaking changes.

## Releases

Releases are managed with [Changesets](https://github.com/changesets/changesets). A pull request that changes the published `@quranjs/api` package should include a changeset: run `pnpm changeset`, pick the bump type (`patch` for a fix, `minor` for a new feature, `major` for a breaking change) and describe the change for the changelog. Changes that don't affect the package, such as documentation or tooling, don't need one.

When changes land on `main`, the release workflow opens or updates a `chore(release): 📦 version packages` pull request that applies the pending changesets. Merging that pull request publishes the new version to npm.
