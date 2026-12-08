# Terraform Studio (AWS, Azure and Google Cloud)

An interactive studio for learning the `hashicorp/aws`, `hashicorp/azurerm` and `hashicorp/google` providers. You pick cloud services, configure them, and get a Terraform project where the resources reference each other. You can then review the code, learn what each block does, and download the project as a ZIP.

## What's in this folder

| Path | Purpose |
| --- | --- |
| `index.html`, `assets/landing.css`, `assets/landing.js` | Landing page: interactive AWS / Azure / Google Cloud chooser (live topology, typed `terraform plan`, keyboard shortcuts, last-used provider). Public. |
| `login.html` | Sign-in page (Google and GitHub through Firebase Authentication). |
| `guide/index.html` | Terraform guide: workflow, HCL, providers, resources, variables, state, modules, safe changes and authentication, with AWS / Azure / Google Cloud code tabs. Public. |
| `tutorials/index.html` | Step-by-step tutorials built on the studios' example architectures, filterable by cloud and level. Public. |
| `reference/index.html`, `assets/reference.js` | Resource reference. It loads one studio's generator sources and lists every resource type with its summary, arguments, attributes and generating service, from that studio's `RES_INFO`, `RES_GUIDE` and `SERVICES`. Public. |
| `assets/pages.css`, `assets/pages.js` | Shared styles and behaviour for the content pages: responsive header with a mobile menu, cloud code tabs, table of contents, tutorial filters. |
| `aws/index.html` | The AWS studio page: a short HTML shell that loads `src/styles.css` and the `src/aws/` scripts. Requires sign-in. |
| `azure/index.html` | The Azure studio page, loading `src/styles.css`, `src/azure/azure.css` and the `src/azure/` scripts. Requires sign-in. See [Terraform Azure Studio](#terraform-azure-studio). |
| `gcp/index.html` | The Google Cloud studio page, loading `src/styles.css`, `src/gcp/gcp.css` and the `src/gcp/` scripts. Requires sign-in. See [Terraform GCP Studio](#terraform-gcp-studio). |
| `assets/auth-config.js` | Firebase web app settings, enabled providers and optional email allow-lists. |
| `assets/auth.js`, `assets/theme.js`, `assets/site.css` | Sign-in logic and page gate, shared light/dark theme, styles for the landing and login pages. |
| `assets/feedback-config.js`, `assets/feedback.js`, `assets/feedback.css` | Feedback form on every page and studio: report a problem, suggest an improvement or ask a question. See [Feedback form](#feedback-form). |
| `assets/aws-icon.png`, `assets/favicon.svg` | AWS studio icon; site, Azure and GCP studio icon. |
| `src/styles.css` | Studio styles shared by all three studios. |
| `src/aws/`, `src/azure/`, `src/gcp/` | Studio sources, one file per service (see [Source layout](#source-layout)). |
| `src/build.py` | Keeps the `<script>` and `<link>` lists in each studio page in step with its `manifest.json`. It can also write single-file bundles. |
| `sample-project-aws/` | Output of the AWS "Guided example: web server in a VPC" preset, exactly as the studio produces it. |
| `sample-project-azure/` | Output of the Azure "Spec journey" preset, exactly as the studio produces it. |
| `sample-project-gcp/` | Output of the Google Cloud "Spec journey" preset (single project), exactly as the studio produces it. `node src/gcp/test.js` fails if it drifts from the generator. |

### Source layout

All three studios use the same layout, with one file per service:

```
src/<aws|azure|gcp>/
  manifest.json            load order: css, generator (also used by test.js), ui
  core.js                  registry links, HCL builders, categories, S() service registry, depsOf()
  services/
    <category>/
      _category.js         helpers shared by the services of this category (loaded first)
      <service id>.js      one S({...}) per file: metadata, fields and the gen() function
  presets.js               "Start from an example" architectures
  engine.js                generation context, project assembly, fmt-style alignment, static checks, highlighting
  learn.js                 resource summaries, guides, topics, CLI, auth and module map
  ui/                      browser-only UI: state, header, drawers, views, Landing Zone designer
  test.js                  generator tests (Node.js)
```

The categories are `landingzone`, `networking`, `compute`, `database`, `storage`, `backup` and `monitoring`. The AWS landing zone is one service with a structured model, so all of it is in `src/aws/services/landingzone/landing_zone.js`: model, starter templates, SCP templates, Control Tower catalog, `lzCheck()` and the generator. Its wizard is `src/aws/ui/lz_wizard.js`.

## Prerequisites

- Any modern browser to use the dashboard.
- Python 3.8+ to run `src/build.py` after adding, removing or reordering a source file.
- A Firebase project for Google and GitHub sign-in (free Spark plan is enough).
- Node.js 18+ to run the generator tests.
- For deploying generated code:
  - Terraform 1.8 or newer. Native S3 state locking needs 1.10 or newer.
  - AWS CLI v2.
  - An AWS identity: IAM Identity Center, a CLI profile, or an IAM role.

## Run locally

No install step is needed. Serve the folder and open the landing page:

```bash
cd terraform-aws-studio
python3 -m http.server 8080
# open http://localhost:8080
```

The page loads JSZip from cdnjs and fonts from Google Fonts. Offline, everything still works except ZIP downloads and sign-in, and the fonts fall back to system fonts.

Until `assets/auth-config.js` is filled in, the login page shows **Continue in local preview mode** on `localhost`, `127.0.0.1` and `file://` so you can work on the studio without signing in. On any other host, the studios stay locked until sign-in is configured.

## Sign-in (Google and GitHub)

Visitors land on `index.html` and choose AWS, Azure or Google Cloud. Opening a studio needs a Google or GitHub sign-in, handled by Firebase Authentication from the browser, so no server is needed.

1. **Create a Firebase project** at <https://console.firebase.google.com>, then go to *Project settings > General > Your apps* and add a **Web app**. Copy `apiKey`, `authDomain`, `projectId` and `appId` into `assets/auth-config.js`. These values identify the project; they are not secrets.
2. **Google**: in *Authentication > Sign-in method*, enable **Google** and pick a support email.
3. **GitHub**:
   1. In *Authentication > Sign-in method*, enable **GitHub** and copy the callback URL it shows (`https://<project>.firebaseapp.com/__/auth/handler`).
   2. On GitHub, open *Settings > Developer settings > OAuth Apps > New OAuth App*. Set the homepage to your site URL and the authorization callback URL to the value from the previous step.
   3. Paste the GitHub **Client ID** and **Client secret** into the Firebase GitHub provider and save. The secret is stored in Firebase, never in this repository.
4. **Authorized domains**: in *Authentication > Settings > Authorized domains*, add the domain that serves the site, for example `ashuu26.github.io`. `localhost` is there by default.
5. Optional: to limit who can open the studios, set `allowedEmailDomains` (for example `['softwareone.com']`) or `allowedEmails` in `assets/auth-config.js`.

If someone signs in with GitHub and Google using the same email, Firebase rejects the second method by default (`account-exists-with-different-credential`), and the login page explains this. To let one person use both, change *Authentication > Settings > User account linking* to "Create multiple accounts for each identity provider".

**What the gate protects.** This is a static site, so the check runs in the browser. It decides who gets the studio experience, but the HTML and JavaScript files are still public to anyone who requests them directly. Don't put secrets or private data in the studio files. For real access control, host the site behind a server-side check such as Firebase Hosting with a function, Cloudflare Access or Azure Static Web Apps authentication.

## Feedback form

Every page, including the sign-in page and the three studios, has a **Feedback** button in the bottom-right corner. Each studio also has a Feedback button in its header, and the footers have a "Send feedback" link. Any element with a `data-feedback` attribute, or a link to `#feedback`, also opens the form.

The form asks for:
- the kind of report: a problem, an improvement or a question
- the area: AWS, Azure or GCP Studio, the learning pages, or the site in general (filled in from the current page)
- a summary and details, plus steps to reproduce for problems
- a reply email (required), prefilled for signed-in users

In a studio, the reporter can also attach their setup: the selected services, Terraform and provider versions, region and layout. Field values are never attached. The page address and browser type are always included, and the form asks people not to paste secrets.

Reports go to every address in `recipients` in `assets/feedback-config.js`. The addresses are stored encoded, so none is readable in the page source or shown in the form. To change one, run `node assets/feedback.js --encode name@example.com` and paste the result into the list. The browser posts each report to [FormSubmit](https://formsubmit.co). FormSubmit emails it as a table to the first address and copies it to the others, with Reply-To set to the reporter.

**One-time activation.** The first report sends an activation email to the first address only. Open it and click *Activate form*. After that, every report reaches all addresses. FormSubmit then emails a random alias for the first address. Put it in `formsubmitAlias` to keep that address out of the page source too.

If a send fails, the form keeps the report and asks the person to try again. A hidden honeypot field filters simple bots, and each browser can send one report a minute. Reports pass through FormSubmit's servers. For full control over that data, point the form at your own endpoint, such as a Firebase function.

## Build and test

There is no build step to run the site. Edit a file under `src/` and reload the page. The studio pages load the sources as plain `<script>` tags, in the order given by `src/<studio>/manifest.json`. The scripts share one global scope, so a name declared in one file is visible in the files loaded after it.

```bash
python3 src/build.py           # after adding, removing or reordering a source file: rewrites the <script> lists
python3 src/build.py --check   # fails if a page does not match its manifest (for CI)
node src/aws/test.js           # AWS generator and validation tests (add --print to dump sample files)
node src/azure/test.js         # Azure generator and static-check tests
node src/gcp/test.js           # Google Cloud generator and static-check tests
```

`build.py` only rewrites the parts of `aws/index.html`, `azure/index.html` and `gcp/index.html` between `<!-- build:css -->` / `<!-- build:js -->` and their closing markers. Edit the rest of each page by hand.

For a host that needs a single file, such as a claude.ai artifact, or for offline use, `python3 src/build.py --bundle dist` writes `dist/aws.html`, `dist/azure.html` and `dist/gcp.html`. Each has the CSS and JS inlined into one strict-mode IIFE. The bundles still link `../assets/`, so keep `dist/` next to `assets/`. On Windows, run Python in UTF-8 mode (`python3 -X utf8 src/build.py`), because the sources contain non-ASCII characters.

## Adding a new service

1. Create `src/aws/services/<category>/<id>.js` with one `S({...})` call. Add the file to `generator` in `src/aws/manifest.json` where it should appear, because services are generated and listed in manifest order. Then run `python3 src/build.py`. Helpers shared by several services of a category go in that category's `_category.js`. A new category also needs a `CATS` entry, a colour token in `styles.css` (light and both dark blocks) and a `CAT_VAR` entry in `src/aws/ui/ui.js`. The fields are:
   - `id`, `name`, `cat`, `diff` (`Beginner`, `Intermediate` or `Advanced`) and `file` (the output file name).
   - `res`: every provider resource type the service generates. Registry links are derived from this list.
   - `deps`: IDs of other services. These drive the dependency suggestions.
   - `suggest(config, has)` (optional): extra dependency IDs that depend on the configuration, such as the service a CloudWatch alarm watches.
   - `kw` (search keywords), `desc`, `use`, `assume` (assumptions shown in the configuration drawer) and `guide` (educational security notes).
   - `fields`: form inputs, each shaped `{ k, l, t: text|number|bool|select|list|multi, d, o, h }`. Optional extras:
     - `when: (config, has) => bool` shows the field only when it applies.
     - `presets` on a select fills other fields when an option is picked.
     - Layout-only entries without `k`: `{ t: 'section', l }` and `{ t: 'note', l, level: 'info' | 'warn' }`.
   - `gen(c, x)`: returns the HCL for `<file>.tf`, or an array of `{ stem, title, desc, body }` to write several flat files (AWS Backup and CloudWatch do this). Use the context helpers:
     - `x.v()` declares a variable and returns `var.name`.
     - `x.o()` adds an output.
     - `x.data()` adds a shared data source.
     - `x.has(id)` checks whether a service is selected, and `x.cfgOf(id)` reads another service's settings.
     - `x.note()` adds a generator note, shown with the file and in the ZIP README.
     - `x.vpcId()`, `x.privateIds()` and `x.publicIds()` return a direct reference, or an input variable when the dependency isn't selected.
2. Add each new resource type to `RES_INFO` in `src/aws/learn.js`. Each entry is a plain-language summary, the key arguments and the key attributes. Optionally add a `RES_GUIDE` entry (why, dependencies, architecture, common mistakes, example) and a `SERVICE_GUIDES` entry.
3. If a terraform-aws-modules module covers the service, add its ID to that module's `covers` list in `MODULES`.
4. Give the service an abbreviation in `ABBR` (`src/aws/ui/ui.js`), and put it in an architecture row in `ARCH_ROWS` (`src/aws/ui/views.js`). Services built from optional parts can list them in `COMPONENTS` (`ui.js`) for the summary panel.
5. Run `node src/aws/test.js`. Every service is generated alone and combined with the others, and the static checks must report no errors. Then run `terraform init` and `terraform validate` on a generated project.

## AWS Backup and Amazon CloudWatch

- **AWS Backup** (Backup category) writes `backup_vault.tf`, `backup_plan.tf`, `backup_selection.tf` and, with Vault Lock on, `backup_vault_lock.tf`. It covers vault encryption, an optional vault access policy, plan rules (time zone, windows, cold storage, continuous backup, copy actions), selection by selected services, tags, ARNs or wildcard resource types, the IAM role with the AWS managed backup, restore and S3 policies, and Vault Lock in governance or compliance mode.
- **Amazon CloudWatch** (Monitoring category) writes `cloudwatch_log_group.tf`, `cloudwatch_alarm.tf`, `cloudwatch_dashboard.tf`, `eventbridge.tf`, `sns.tf` and `backup_notifications.tf`, each only when something in it is turned on. It covers log groups and streams, metric filters, metric and composite alarms whose dimensions reference the selected EC2, ALB, RDS or Lambda, a dashboard built from the selected services, EventBridge rules and an SNS topic whose policy allows only the services that publish to it.
- With both selected, CloudWatch adds backup job failure and completion rules, vault notifications, and a backup jobs dashboard widget.
- Restores are not generated: Terraform has no resource that runs a restore job. `aws_backup_region_settings` is not generated either, because the opt-in settings are account-wide.
- EventBridge resources keep their original Terraform names (`aws_cloudwatch_event_rule`, `aws_cloudwatch_event_target`). Rules use `state`, because `is_enabled` is deprecated.

## AWS Landing Zone

The **Landing Zone** tab builds a multi-account foundation. It is one catalog service (`landing_zone`, category Landing Zone) whose configuration is a structured model edited in a nine-step wizard instead of the drawer form: Type, Organization, OUs, Accounts, Placement, Governance (SCPs), Control Tower, Review and Generate.

- **Enterprise** uses AWS Organizations and AWS Control Tower. **Non-Enterprise** uses AWS Organizations only; the Control Tower step is disabled. Neither model is presented as better.
- Both starter templates are listed under "Start from an example" too. Every OU, account and policy in them can be renamed, moved or removed.
- Model, templates, checks and the generator live in `src/aws/services/landingzone/landing_zone.js`. The UI is in `src/aws/ui/lz_wizard.js`. Because the model is not form fields, the service provides `defaults()` instead of `fields`, and `openConfig` sends it to the wizard.

Generated files (flat, like every other service):

| File | Resources |
| --- | --- |
| `organization.tf` | `aws_organizations_organization` (create, or `import` block), or `data.aws_organizations_organization` for an existing one |
| `organizational_units.tf` | `aws_organizations_organizational_unit`; nested OUs reference their parent |
| `default_accounts.tf`, `custom_accounts.tf` | `aws_organizations_account`; placement is its `parent_id` |
| `existing_accounts.tf` | `import` blocks for accounts to adopt and move; referenced accounts are only IDs in `var.existing_account_ids` |
| `service_control_policies.tf`, `scp_attachments.tf` | `aws_organizations_policy` (type `SERVICE_CONTROL_POLICY`, `jsonencode` content) and `aws_organizations_policy_attachment` to the root, OUs or accounts |
| `control_tower_roles.tf` | The three documented service roles in `/service-role/` (Enterprise, new landing zone) |
| `control_tower.tf` | `aws_controltower_landing_zone` with a landing zone 4.0 manifest |
| `control_tower_baselines.tf` | `aws_controltower_baseline` (AWSControlTowerBaseline 5.0) to register OUs and enroll their accounts |
| `control_tower_controls.tf` | `aws_controltower_control` with the documented legacy control identifiers |
| `account_factory.tf` | `aws_servicecatalog_provisioned_product` of the "AWS Control Tower Account Factory" product |

Design decisions and limits:

- There is no account-to-OU attachment resource in the provider. Moving an account is a change to `parent_id`, and existing accounts are adopted with `import` blocks and `ignore_changes = [name, email]`, so they are never recreated.
- Enterprise accounts default to `role_name = "AWSControlTowerExecution"`, which Control Tower needs to enroll an account when its OU is registered.
- SCP templates come from [aws-samples/service-control-policy-examples](https://github.com/aws-samples/service-control-policy-examples). No SCP is created or attached unless the user adds it and picks targets. User-supplied policy text is quoted with `lzq()`, which escapes IAM policy variables such as `${aws:PrincipalAccount}` to `$${...}`.
- Not generated, because the provider has no resource for them: landing zone repair and reset, mandatory controls, Account Factory network and blueprint settings, and single-account enrollment without registering the OU. The wizard and the Generate step list these with their alternatives.
- No credentials are generated. Account emails are placeholders in `var.accounts`. Account Factory needs `account_factory_provisioning_artifact_id`, which has no default.
- The checks in `lzCheck()` cover the OU hierarchy (duplicates, missing parents, more than five levels, loops), account emails and IDs, placement, SCP JSON, size and the 5-per-target quota, and Control Tower prerequisites (Log Archive and Audit in one top-level OU, home Region governed, controls only on registered OUs).

Checked on 2026-10-01: the Enterprise and Non-Enterprise templates, plus imported organization, existing organization, existing landing zone, Account Factory, every SCP template, a JSON SCP and a combination with VPC, Transit Gateway, S3, AWS Backup and CloudWatch, all pass `terraform validate` with hashicorp/aws 6.67.0 and Terraform 1.16.4.

## Updating provider versions

- In `src/aws/engine.js`, `PROVIDER_SNAPSHOT` records the latest `hashicorp/aws` release seen and the date it was checked. It is currently **6.56.0, checked 2026-09-25**. Update it from https://registry.terraform.io/providers/hashicorp/aws/latest.
- The constraint options offered in the header are in `PROVIDER_OPTIONS` (`src/aws/ui/ui.js`). The default `~> 6.0` accepts any 6.x release. `terraform init` resolves the newest matching release and records it in `.terraform.lock.hcl`.
- `TF_VERSIONS` controls the Terraform version selector, which sets `required_version`.
- When a new major provider version ships, review its upgrade guide on the Registry. Then re-run `node src/aws/test.js`, and run `terraform validate` against the new version for a sample of presets.

## How generation works

1. The dashboard walks the selected services in catalog order and calls each service's `gen(config, ctx)`.
2. Generators reference each other directly when both are selected, for example `subnet_id = values(aws_subnet.private)[0].id`. When a dependency isn't selected, the generator declares an input variable such as `var.vpc_id` instead.
3. Variables, outputs and shared data sources are collected along the way. The engine then writes these files:
   - `providers.tf`, `locals.tf`, `variables.tf` and `data.tf`.
   - One file per service, or one file per part for AWS Backup and CloudWatch.
   - `outputs.tf` and `terraform.tfvars.example`.
4. `tidy()` aligns `=` signs and blank lines in the style of `terraform fmt`. As in `fmt`, an attribute whose value spans several lines is not padded.
5. The code follows these conventions:
   - Default tags go on the provider, and names are built from a `name_prefix` local.
   - Security group rules are separate resources, and EC2 instances require IMDSv2.
   - Volumes use encrypted gp3, and S3 buckets block public access and enforce bucket-owner object ownership.
   - RDS and Aurora use `manage_master_user_password`, so no password is ever written.
   - WAF for CloudFront uses a `us_east_1` provider alias.

## How Registry documentation is referenced

Every Registry URL is derived from a real resource type (see `docUrl` in `src/aws/core.js`). Resources map to `https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/<name>` and data sources to `.../docs/data-sources/<name>`. Module links point to `https://registry.terraform.io/modules/terraform-aws-modules/<module>/aws/latest`. No URLs are invented, and each link opens the live `latest` page.

The argument and attribute lists in `learn.js` are a hand-curated, commonly used subset. They are not a copy of the full schema.

## Limitations

- **Validation is static only.** The checks run in the browser and cover:
  - brackets and strings
  - undeclared and unused variables
  - unresolved references
  - outputs
  - the provider block
  - a scan for credentials and secrets
  - design rules such as security group ports and ASG sizes

  They are not `terraform validate`, which needs the provider schema. Always run `terraform init` and `terraform validate` before trusting generated code.
- **Provider versions are a snapshot.** The published page cannot fetch the Registry, because the host's content-security policy blocks it.
- **The stack differs from the spec.** It uses vanilla JavaScript rather than React, TypeScript and Tailwind, and a lightweight custom editor rather than Monaco. Both choices keep the app free of build dependencies.
- **Category layout prefixes file names instead of using subfolders.** Terraform only loads `.tf` files from the working directory, so category subfolders would turn into modules that nothing calls. Module-based structure is explained in the Modules tab rather than generated.
- **Single-file downloads come as ZIPs.** When the dashboard is published on claude.ai, `.tf` is not an allowed download type, so single files are wrapped in a `.zip`. When you run it locally, downloads use the browser directly.
- **Generated code is for learning, not a production baseline.** It uses one shared security group, a single NAT gateway and simplified IAM. The assumptions for each service are listed in its configuration drawer.

## Terraform Azure Studio

The Azure studio follows the same workflow as the AWS studio: **select category → select services → configure → generate → review → learn → validate → copy or download**. It targets `hashicorp/azurerm` 5.x and ships 63 services in seven categories: Landing Zone, Compute, Storage, Networking, Database, Backup and Monitoring.

### Source layout (`src/azure/`)

The Azure studio uses the [shared source layout](#source-layout). Each folder under `src/azure/services/` holds one file per service, plus a `_category.js` with the category's description and shared helpers:

| Folder | Services and shared helpers |
| --- | --- |
| `landingzone/` | Resource groups, management groups (Enterprise CAF archetypes or Standard), Azure Policy definitions, initiatives and assignments, RBAC, locks, budgets. `_category.js` holds the built-in policy GUIDs and the management group models. |
| `networking/` | VNet, subnets (special and delegated subnets are added automatically), NSG, ASG, route table, NAT gateway, public IP, Load Balancer, Application Gateway and WAF, Front Door, VPN gateway, ExpressRoute, Virtual WAN, hub-and-spoke, private DNS, private endpoints, Azure Firewall, DDoS, Bastion. `_category.js` holds `subnetPlan()`, `peTargets()` and `dnsZonesFor()`. |
| `compute/` | Linux/Windows VMs, managed disks, managed identity, scale sets with autoscale, AKS, ACR, Container Instances, Container Apps, App Service, Flex Consumption Functions. |
| `storage/` | Storage account with data protection, containers, file shares, queues, tables, lifecycle, network rules. |
| `database/` | Azure SQL (server, database, elastic pool), PostgreSQL and MySQL flexible servers, Cosmos DB (NoSQL or MongoDB), Azure Managed Redis. |
| `backup/` | Recovery Services vault, VM and Azure Files backup, Backup vault for blobs, Azure Site Recovery. |
| `monitoring/` | Log Analytics, Application Insights, diagnostic settings (resources and Activity Log), action groups, alerts, workbook, VM Insights data collection. `_category.js` holds `diagTargets()` and `metricAlerts()`. |

The other files:
- `core.js`: metadata model, HCL builders, Registry links, regions and CIDR helpers.
- `engine.js`: generation context, project assembly, `fmt`-style alignment, static checks and highlighting.
- `learn.js`: resource summaries checked against the azurerm schema, guides, topics, CLI, authentication and the Azure Verified Module map.
- `presets.js`: example architectures and the Enterprise and Standard landing zone templates.
- `ui/`: UI state, the seven tabs and the Landing Zone designer.
- `azure.css`: the Azure accent layer on top of `src/styles.css`.

### Build and test

```bash
node src/azure/test.js     # 115 generator and static-check tests; non-zero exit on failure
python3 src/build.py       # only after adding, removing or reordering a source file
```

Run it locally the same way as the AWS studio (`python3 -m http.server 8080` at the repo root, then open `/azure/`). With Firebase configured, sign-in is required. Local preview mode only appears while `assets/auth-config.js` is empty.

### How Terraform generation works

1. Selected services are generated in catalog order. Each `gen(config, x)` returns HCL and registers variables (`x.v`), outputs (`x.o`), locals and shared data sources.
2. Services reference each other directly when both are selected (`subnet_id = azurerm_subnet.this["app"].id`, `azurerm_private_dns_zone.this["blob"].id`). When a dependency is missing, the generator asks for an ID through a variable instead (`var.app_subnet_id`), or reads an existing resource group with a data source. Nothing is added silently: dependencies are shown on cards, in the configuration drawer and as "Recommended dependencies" with a confirm button.
3. The engine writes `providers.tf` (azurerm with `features {}`; aliases `azurerm.connectivity` and `azurerm.management` in multi-subscription mode), `locals.tf`, `variables.tf`, `data.tf`, one file per service, `outputs.tf` and `terraform.tfvars.example`.
4. Conventions: names follow `<abbreviation>-<project>-<environment>` (CAF style), globally unique names add a stable 6-character hash of the subscription, and every taggable resource sets `tags = local.common_tags` because azurerm has no provider-level default tags.
5. Security defaults: no client secrets, passwords, keys or SAS tokens are generated. Azure SQL and PostgreSQL use Microsoft Entra ID only; MySQL takes `administrator_password_wo` from an ephemeral variable (Terraform 1.11+), so the password never reaches state; Windows VM passwords and the VPN shared key are sensitive variables with no default. Storage disables shared keys and anonymous access; PaaS services turn public access off when private endpoints are selected.

### Landing Zone

The Landing Zone tab offers **Enterprise** (management groups Platform/Management/Connectivity/Identity, Landing Zones/Corp/Online, Sandbox, Decommissioned; multi-subscription; hub-and-spoke with Azure Firewall and Bastion; policy, RBAC, locks, budget, central logging and backup) or **Standard** (one subscription with a VNet, NSGs, policy, RBAC, a lock and logging). The template lists every service it adds before anything changes, and each part stays an ordinary, editable service. Built-in policies are referenced by their fixed GUIDs (Allowed locations, Require a tag on resource groups, Inherit a tag from the resource group, storage guardrails, Microsoft cloud security benchmark). Modify assignments get a system-assigned identity and the Contributor role the built-in definition requires.

Management group and subscription operations need tenant-level permissions. Creating subscriptions (`azurerm_subscription` aliases) is off by default and needs a billing account role.

### How documentation is referenced

- **Terraform Registry:** every link is derived from a real resource type by `docUrl()` in `core.js`: `https://registry.terraform.io/providers/hashicorp/azurerm/latest/docs/resources/<type without azurerm_>` (data sources use `data-sources/`). No URL is typed by hand.
- **Microsoft Learn:** each service has one `azdoc` link to its official overview page on learn.microsoft.com.
- **Modules:** the Modules tab lists Azure Verified Modules (`Azure/avm-*/azurerm`) with version, required inputs and outputs read from the Registry API on 2026-10-06. Switching to "Terraform Registry modules" shows starter module blocks; they are never added to the ZIP in place of the generated resources.

### Updating the AzureRM provider version

- `PROVIDER_SNAPSHOT` in `src/azure/engine.js` records the latest `hashicorp/azurerm` seen: **5.8.0, checked 2026-10-06** (from `https://registry.terraform.io/v1/providers/hashicorp/azurerm`). The header offers `~> 5.0`, `~> 5.8` and `>= 5.0, < 6.0`.
- On a new release, run `node src/azure/test.js`, then generate the all-services project and every preset and run `terraform init` and `terraform validate` against it. Read the provider upgrade guide on the Registry before a major version.

### Adding a service

1. Create `src/azure/services/<category>/<id>.js` with one `S({...})` call, add it to `generator` in `src/azure/manifest.json` in catalog order, and run `python3 src/build.py`. The entry has `id`, `name`, `cat`, `diff`, `file`, `res` (main type first), `azdoc`, `deps`, optional `suggest()`, `kw`, `desc`, `use`, `assume`, `guide`, `fields` and `gen(c, x)`. Use the context helpers: `x.rgArgs(cat)`, `x.subnetId(key)`, `x.specialSubnetId(key)`, `x.dnsZoneId(key)`, `x.law()`, `x.uai()`, `x.vm()`, `x.scope()`, `x.n(abbr)` and `x.uname(abbr, max)`.
2. Add every new type to `RES_INFO` in `learn.js` (summary, key arguments, key attributes). `test.js` fails if a generated type has no entry.
3. Give it an abbreviation in `ABBR` (`src/azure/ui/ui.js`) and a row in `ARCH_ROWS` (`src/azure/ui/views.js`). If an Azure Verified Module covers it, add it to `MODULES`.
4. A service that needs its own subnet adds it in `subnetPlan()` (`services/networking/_category.js`); one with a private endpoint adds a row in `peTargets()`; one that emits diagnostics adds a row in `diagTargets()` (`services/monitoring/_category.js`).
5. Landing zone templates are `LZ_TEMPLATES` in `presets.js`; backup and monitoring resources follow the same pattern in `services/backup/` and `services/monitoring/`.
6. Run `node src/azure/test.js`, then `terraform validate` on a generated project.

### Verification performed

Checked on 2026-10-06 with Terraform 1.14.8 and hashicorp/azurerm 5.8.0: every service generated alone, all 63 together (single and multi-subscription), every preset, both landing zone templates and ten alternate configurations (Windows VMs and scale sets, per-layer resource groups, MongoDB serverless Cosmos DB, public databases, Premium block-blob and file storage, Standard management groups with subscription aliases, private Container Instances, VNet-integrated apps, Premium firewall, Basic Bastion, private AKS with Virtual WAN) pass `terraform validate`. The same runs were repeated with variable defaults inlined as literals, so the provider also checked SKU and enum values. Generated files are identical to `terraform fmt` output. Nothing was applied to a real subscription, so `terraform plan` and `apply` were not run.

### Azure limitations

- **The stack differs from the spec.** Vanilla JavaScript, a custom editor and an SVG diagram instead of React, TypeScript, Tailwind, Monaco and React Flow, to match the AWS studio and keep the app free of build dependencies. The UI code in `src/azure/ui/` was adapted from `src/aws/ui/` rather than shared; extracting a common core is a sensible next step.
- **Validation in the page is static only** (labelled "Client-side static validation"). The page cannot run Terraform or fetch the Registry, so provider and module versions are snapshots.
- **Category layout prefixes file names** instead of creating folders, because Terraform only loads `.tf` files from the working directory. Module-based layout is the Modules tab.
- **Not generated:** Site Recovery replicated VMs (they need a DR network and per-disk mapping), ExpressRoute peerings and gateway connections (they follow provider provisioning), HTTPS listeners with certificates, customer-managed keys, and Key Vault.
- **Generated code is a learning baseline,** not a production design: review sizes, SKUs, regions and costs (DDoS Network Protection, Azure Firewall, VPN gateways and ExpressRoute have significant fixed monthly costs).

## Terraform GCP Studio

The Google Cloud studio follows the same workflow as the AWS and Azure studios: **select category → select services → configure → generate → review → learn → validate → copy or download**. It targets `hashicorp/google` 8.x and ships 57 services in seven categories: Landing Zone, Compute, Storage, Networking, Database, Backup and Monitoring.

### Source layout (`src/gcp/`)

The GCP studio uses the [shared source layout](#source-layout):

| Folder | Services and shared helpers |
| --- | --- |
| `landingzone/` | Project (and Shared VPC host project) with billing, Project APIs, folders, organization policies, IAM bindings, budget alerts, essential contacts, Resource Manager tags. `_category.js` holds `FOLDER_MODELS` (Enterprise foundations or Standard), `folderFor()` and `ORG_CONSTRAINTS`. |
| `networking/` | Custom-mode VPC, subnets with GKE secondary ranges, firewall rules, Cloud NAT, static IPs, external HTTPS and internal load balancers, Cloud Armor, Cloud DNS, private services access, Private Service Connect for Google APIs, HA VPN, Partner Interconnect, hub-and-spoke peering, Shared VPC, Serverless VPC Access. `_category.js` holds `subnetPlan()` and the health-check and IAP ranges. |
| `compute/` | Service account (optional GitHub Workload Identity Federation and GKE Workload Identity binding), Compute Engine VMs, persistent disks, managed instance groups with autoscaling, GKE (Autopilot or Standard), Artifact Registry, Cloud Run, Cloud Run functions. |
| `storage/` | Cloud Storage bucket, Filestore, Pub/Sub, Cloud KMS (with grants to each service agent through `kmsAgents()`), Secret Manager. |
| `database/` | Cloud SQL for PostgreSQL and MySQL (IAM database authentication; `sqlInstance()` and `sqlTier()` in `_category.js`), AlloyDB, Spanner, Firestore, Bigtable, Memorystore for Redis, BigQuery. |
| `backup/` | Backup vault, VM backup plan (Backup and DR), snapshot schedule, Backup for GKE. |
| `monitoring/` | Log bucket, log sink, log-based metric, notification channels, alert policies built from the selection, uptime check, dashboard, Data Access audit logs. |

The other files match the Azure studio: `core.js`, `engine.js`, `learn.js` (resource summaries checked against the hashicorp/google docs, guides, topics, CLI, authentication and the Cloud Foundation Toolkit module map), `presets.js`, `ui/` and `gcp.css`.

### Build and test

```bash
node src/gcp/test.js       # 186 generator and static-check tests; non-zero exit on failure
python3 src/build.py       # only after adding, removing or reordering a source file
```

Open `/gcp/` from a local server at the repo root, as for the other studios.

### How Terraform generation works

1. Services reference each other when both are selected (`subnetwork = google_compute_subnetwork.this["app"].id`). A missing dependency becomes a variable (`var.network_id`), and recommended dependencies are only added after you confirm.
2. `providers.tf` configures the region and `default_labels = local.common_labels`, and has no credentials. A `gcs` backend is included as a commented example. Every resource sets `project` explicitly, so nothing depends on the provider's default project.
3. **Project architecture.** *Single project* puts everything in `local.project_id`. *Shared VPC* creates network resources (VPC, subnets, firewall, NAT, private access, VPN) in `local.host_project_id` and workloads in the service project. When Project APIs is selected, both IDs are read from the `google_project_service` resources, so every resource waits for its API.
4. Names follow `<project>-<environment>-<suffix>`; globally unique names (buckets) add a stable 6-character hash. Labels are lowercase.
5. Security defaults: no service account keys, passwords or tokens. Cloud SQL uses IAM database authentication; the HA VPN shared secret is a write-only sensitive variable; buckets enforce uniform access and public access prevention; GKE uses Workload Identity (built into Autopilot; set explicitly with Shielded nodes and the GKE metadata server on Standard). With Cloud KMS selected, buckets, disks, Pub/Sub, Artifact Registry, BigQuery and GKE secrets (application-layer encryption) use the key, and the service agents get `cryptoKeyEncrypterDecrypter`. Multi-region buckets and datasets fall back to Google-managed keys, with a note, because the key ring is regional. `deletion_protection` follows `var.deletion_protection`.

### Landing Zone

The Landing Zone tab offers **Enterprise**: enterprise foundations folders (Bootstrap, Common, Network, Production, Non-production, Development), a Shared VPC host project and a service project, organization policies at the organization, tags, IAM, budget, essential contacts, Cloud NAT, private services access, a central log sink and Data Access audit logs. It also offers **Standard**: one project in a Platform / Workloads / Sandbox layout, with policies on the project, a VPC and a central log bucket. The designer draws the organization → folders → projects tree and lists every service before anything is added. Organization-level resources need roles on the organization (`folderAdmin`, `orgpolicy.policyAdmin`, `compute.xpnAdmin`) and `billing.user` on the billing account.

### How documentation is referenced

- **Terraform Registry:** `docUrl()` in `core.js` derives every link from the resource type (`https://registry.terraform.io/providers/hashicorp/google/latest/docs/resources/<type without google_>`).
- **Google Cloud docs:** each service has one `gcpdoc` link on cloud.google.com.
- **Modules:** the Modules tab lists Cloud Foundation Toolkit modules (`terraform-google-modules/*/google`, with submodules where relevant). Their versions, required inputs and outputs were read from the Registry API on 2026-12-06.

### Updating the Google provider version

`PROVIDER_SNAPSHOT` in `src/gcp/engine.js` records **8.12.0, checked 2026-12-06**. The header offers `~> 8.0`, `~> 8.12` and `>= 8.0, < 9.0`. After a new release, run `node src/gcp/test.js`, then `terraform init` and `terraform validate` on the all-services project and every preset.

### Adding a service

1. Create `src/gcp/services/<category>/<id>.js` with one `S({...})` call (`id`, `name`, `cat`, `diff`, `file`, `res`, `apis`, `gcpdoc`, `deps`, optional `suggest()`, `kw`, `desc`, `use`, `assume`, `guide`, `fields`, `gen(c, x)`). Add it to `src/gcp/manifest.json` and run `python3 src/build.py`. Use `x.p` (the `project =` line), `x.np()` for network resources, `x.network()`, `x.subnet(key)`, `x.psa()`, `x.sa()`, `x.kms()`, `x.n()`, `x.uname()` and `x.protect()`.
2. List the APIs the service needs in `apis`, and add every new type to `RES_INFO` in `learn.js` (`test.js` fails without it).
3. Add an abbreviation in `ABBR` (`ui/ui.js`), a row in `ARCH_ROWS` (`ui/views.js`) and, if a module covers it, an entry in `MODULES`.

### Verification performed

On 2026-12-06 these runs had no errors and no unresolved references:
- every service alone
- all 57 together, in both single-project and Shared VPC mode and with the category layout
- every preset and both landing zone templates
- 312 variants that change one select or bool option at a time

The argument and block names in the generated HCL were compared with the cached hashicorp/google Registry docs, and every name matched. The only exception is `node_config` in `google_container_node_pool`: its docs defer to the `google_container_cluster` schema, where every argument the studio uses is listed.

**`terraform validate` has not been run on the GCP output**, so do that before relying on it. Nothing was applied to a real project.

### GCP limitations

- **Validation in the page is static only**, and provider and module versions are snapshots.
- **Organization-level services** (folders, organization policies at org scope, tags, essential contacts, Shared VPC host) need an organization; personal accounts can use the single-project mode with the project parent set to "No organization".
- **Not generated:** a VPN peer configuration on the on-premises side, Interconnect VLAN activation (it follows the partner's provisioning), managed SSL certificates for domains you do not control yet, VPC Service Controls perimeters and Cloud Identity groups.
- **Generated code is a learning baseline:** review machine types, regions and costs. Spanner, AlloyDB, Interconnect, Filestore and GKE Standard node pools bill while idle.
