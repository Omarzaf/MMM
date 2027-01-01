# Security reporting

This project contains static reading sites and local research/build tools.
Report suspected credential exposure, unsafe file or URL handling, executable
content isolation failures, or unintended private-data publication privately.
Do not put credentials, private data, exploit details or full scanner reports in
public issues, pull requests or discussions.

## Private reporting availability

GitHub private vulnerability reporting was **disabled on 10 October 2026**. No
private email address or alternative reporting service is configured in this
repository. The owner must establish and publish a private reporting channel
before sensitive reports can be accepted through the repository.

If the Security tab later offers **Report a vulnerability**, use that private
GitHub flow. If it is absent, hold the detailed report until the owner supplies
a private channel, or use an existing trusted private channel already agreed
with the owner. Do not assume a public issue becomes private because it has a
security label.

Once a private route is available, provide the affected entry/path and commit,
impact, a harmless minimal reproduction, and proposed mitigation. Redact secret
values and personal information. Avoid testing against production or third-party
systems without separate authorization. No response-time commitment is promised.

## Maintainer handling

Confirm the affected revision and whether the issue is in a public browser
artifact, a local tool, unpublished material or Git history. Keep reports and
raw scanner output private. Review credentials through the relevant provider;
removing a committed value does not revoke it. Review source, generated output
and historical exposure separately before a release.

The verification workflow checks existing offline tests and builds for entries
II and III. A successful run is not a security certification, legal review,
source-verification refresh, rights clearance or publication approval. Entries
I and IV do not yet have an equivalent automated verification job.

The public repository already includes presentation source. This policy does
not make those files or earlier history private. Future publication must follow
the code/data and private-design boundary in [CONTRIBUTING.md](CONTRIBUTING.md).
