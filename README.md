# Customer Innovation

Working prototypes the Customer Innovation Team builds together with customers, for humans and agents. Customers shape each prototype by trying it and telling us what to change, and they can come back as it evolves. Teams with similar needs can find the same prototype here, try it on their own, and contribute to what comes next.

Gallery: <https://microsoft.github.io/customer-innovation/>

## Try a prototype

Prototypes in this repository each have their own folder under [`prototypes/`](prototypes/README.md), and the gallery shows them all. Work IQ lives in its own repository:

| Prototype | Try it | Code | Feedback |
| --- | --- | --- | --- |
| Work IQ + Shared-Memory MCP | [Live showcase](https://customer-innovation.github.io/workiq-agent-poc/) | [workiq-agent-poc](https://github.com/customer-innovation/workiq-agent-poc) and its [`AGENTS.md`](https://github.com/customer-innovation/workiq-agent-poc/blob/main/AGENTS.md) | [Issues](https://github.com/customer-innovation/workiq-agent-poc/issues) |
| Agent-Driven Test-Tenant Automation | [Playbook](https://github.com/customer-innovation/workiq-agent-poc/blob/main/docs/agent-admin-automation.md) | [Scripts](https://github.com/customer-innovation/workiq-agent-poc/tree/main/scripts) | [Issues](https://github.com/customer-innovation/workiq-agent-poc/issues) |

## Give feedback

Say what worked, what got in your way, and what you need next. For the gallery and the prototypes in this repository, open an issue in [this repository's issues](https://github.com/microsoft/customer-innovation/issues) and start its title with the prototype's folder name in brackets, such as `[folder-name]`. For Work IQ, use [its repository's issues](https://github.com/customer-innovation/workiq-agent-poc/issues). Search the existing issues first, because someone with a similar need may already be there. For security issues, follow [SECURITY.md](SECURITY.md) instead.

## How this repository is organized

- **The gallery** is plain static files at the root: `index.html`, `assets/`, `fonts/`, and `llms.txt`, the guide for agents. Nothing needs building.
- **Prototypes** each live in their own self-contained folder under [`prototypes/`](prototypes/README.md).
- **`templates/prototype/`** holds the starting files for a new prototype.
- **`scripts/`** holds `gallery.mjs`, which adds each prototype to the gallery and the agent guide, `check-site.mjs`, which checks paths, links, prototypes, and privacy mistakes, and their tests.
- **Work IQ** lives in its own repository, and the gallery links to it there.

Every prototype uses publicly documented APIs and synthetic data. Never add customer data, credentials, or anything that isn't ready to be public.

## Add a prototype

[CONTRIBUTING.md](CONTRIBUTING.md) has the steps, the rules for what may go in a prototype, and the review checklist. Coding agents also follow [AGENTS.md](AGENTS.md).

## Preview the gallery

The site uses relative paths, so it works at any address. To see it as it will appear at `/customer-innovation/`, run this from the folder that contains your clone:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000/customer-innovation/>.

## Publish

The site is ready for GitHub Pages and has no deployment workflow. A repository administrator publishes it from **Settings > Pages > Deploy from a branch**, with `main` and `/ (root)`. It then appears at <https://microsoft.github.io/customer-innovation/>.

## License and credits

This project is licensed under the [MIT License](LICENSE). The gallery's design, art, and styles come from earlier open-source work, credited with their licenses in [NOTICE.md](NOTICE.md).

## Contributing

This project welcomes contributions and suggestions.  Most contributions require you to agree to a
Contributor License Agreement (CLA) declaring that you have the right to, and actually do, grant us
the rights to use your contribution. For details, visit [Contributor License Agreements](https://cla.opensource.microsoft.com).

When you submit a pull request, a CLA bot will automatically determine whether you need to provide
a CLA and decorate the PR appropriately (e.g., status check, comment). Simply follow the instructions
provided by the bot. You will only need to do this once across all repos using our CLA.

This project has adopted the [Microsoft Open Source Code of Conduct](https://opensource.microsoft.com/codeofconduct/).
For more information see the [Code of Conduct FAQ](https://opensource.microsoft.com/codeofconduct/faq/) or
contact [opencode@microsoft.com](mailto:opencode@microsoft.com) with any additional questions or comments.

## Trademarks

This project may contain trademarks or logos for projects, products, or services. Authorized use of Microsoft
trademarks or logos is subject to and must follow
[Microsoft's Trademark & Brand Guidelines](https://www.microsoft.com/legal/intellectualproperty/trademarks/usage/general).
Use of Microsoft trademarks or logos in modified versions of this project must not cause confusion or imply Microsoft sponsorship.
Any use of third-party trademarks or logos are subject to those third-party's policies.
