# PasswordTracker — High-Level Architecture Design

## 1. Overview

PasswordTracker is a Salesforce application that allows authorised users to securely store, reveal, and update login credentials (username and password) against Account records. Every interaction with credentials is recorded in a tamper-evident audit log.

---

## 2. Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                     Salesforce Org (Target)                     │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                  Presentation Layer                      │   │
│  │                                                          │   │
│  │   Account Record Page                                    │   │
│  │   ┌────────────────────────────────┐                     │   │
│  │   │  Show Credentials              │                     │   │
│  │   │  (Quick Action Button)         │                     │   │
│  │   └────────────────┬───────────────┘                     │   │
│  │                    │ opens modal                         │   │
│  │   ┌────────────────▼───────────────┐                     │   │
│  │   │  showCredentials (LWC)         │                     │   │
│  │   │  - Masked view                 │                     │   │
│  │   │  - Reveal view                 │                     │   │
│  │   │  - Edit / Save view            │                     │   │
│  │   └────────────────┬───────────────┘                     │   │
│  └────────────────────┼─────────────────────────────────────┘   │
│                       │ @AuraEnabled calls                      │
│  ┌────────────────────▼─────────────────────────────────────┐   │
│  │                  Business Logic Layer                    │   │
│  │                                                          │   │
│  │   CredentialController (Apex, with sharing)              │   │
│  │   ┌──────────────────────────────────────────────────┐   │   │
│  │   │  getCredentials()     — fetch, no audit log      │   │   │
│  │   │  revealCredentials()  — fetch + audit log        │   │   │
│  │   │  saveCredentials()    — update + audit log       │   │   │
│  │   └──────────────────────┬───────────────────────────┘   │   │
│  └─────────────────────────┼────────────────────────────────┘   │
│                             │ DML / SOQL                        │
│  ┌──────────────────────────▼───────────────────────────────┐   │
│  │                    Data Layer                            │   │
│  │                                                          │   │
│  │   Account                    PasswordAuditLog__c         │   │
│  │   ┌──────────────────┐       ┌──────────────────────┐    │   │
│  │   │ Username__c      │◄──────│ Account__c (MD)      │    │   │
│  │   │ Password__c      │       │ Action__c            │    │   │
│  │   └──────────────────┘       │ CreatedById          │    │   │
│  │                              │ CreatedDate          │    │   │
│  │                              └──────────────────────┘    │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

---

## 3. Layers

### 3.1 Presentation Layer
- **showCredentials (LWC)** — Lightning Web Component rendered as a modal Quick Action on the Account page. Manages three UI states: masked (default), revealed, and edit. Credentials are never loaded on component open — data is fetched only on explicit user action.
- **Account.Show_Credentials (Quick Action)** — Entry point button placed in the Account page layout action bar.

### 3.2 Business Logic Layer
- **CredentialController (Apex)** — Runs `with sharing`, respecting record-level access. Uses `WITH SECURITY_ENFORCED` on all SOQL to honour field-level security. Exposes three `@AuraEnabled` methods:

| Method | Audit Log | Purpose |
|---|---|---|
| `getCredentials` | No | Silently fetches credentials for the edit form |
| `revealCredentials` | Yes — `Revealed Credentials` | Fetches and logs when user explicitly reveals |
| `saveCredentials` | Yes — `Changed Credentials` | Updates fields and logs the change |

### 3.3 Data Layer
- **Account.Username__c / Password__c** — Text(255) fields storing the credentials. Excluded from the page layout; accessible only via the LWC.
- **PasswordAuditLog__c** — Master-Detail child of Account. Auto-number name, `Action__c` picklist, and standard `CreatedById` / `CreatedDate` for immutable who/when tracking.

---

## 4. LWC State Machine

```
         ┌──────────┐
  open   │          │  click Reveal
 ───────►│  MASKED  ├─────────────────────────────────────┐
         │          │  (revealCredentials — logs reveal)   │
         │          │  click Edit                          │
         └──────────┘  (getCredentials — no log)           │
                │                                          ▼
                ▼                                   ┌──────────────┐
         ┌──────────┐  click Edit                   │              │
         │          ├──────────────────────────────►│   REVEALED   │
         │  EDITING │                               │              │
         │          │◄──────────────────────────────┤              │
         └────┬─────┘  click Cancel                 └──────────────┘
              │        (returns to prior state)
              │ click Save
              │ (saveCredentials — logs change)
              ▼
         ┌──────────────┐
         │   REVEALED   │  (shows updated values + success toast)
         └──────────────┘
```

---

## 5. Security Model

| Concern | Approach |
|---|---|
| Field-level security | FLS granted to System Administrator profile only; enforced in Apex via `WITH SECURITY_ENFORCED` |
| Record-level security | `with sharing` on Apex — Account sharing rules are respected |
| Credential visibility | Fields excluded from page layout; only accessible through the LWC modal |
| Audit integrity | `CreatedById` and `CreatedDate` are platform-managed and cannot be overwritten by DML |
| Audit completeness | Separate Apex methods for reveal vs. edit — only genuine reveals log `Revealed Credentials` |

---

## 6. Deployment Overview

| Item | Value |
|---|---|
| Repository | github.com/77hajo/PasswordTracker |
| Branch | feature/password-tracker |
| Target org alias | PasswordTracker |
| API version | 64.0 |
| CLI tool | Salesforce CLI (sf) |

**Deployment order** (inter-component dependencies require two phases):
1. `PasswordAuditLog__c` object and fields
2. Account fields, Apex class, LWC, Quick Action, Profile, Tab

---

## 7. Limitations & Future Considerations

| Item | Detail |
|---|---|
| Password encryption | `Password__c` is plain Text — not encrypted beyond Salesforce's standard org-level encryption. Salesforce Shield Platform Encryption should be evaluated for higher security requirements. |
| API access | Field masking is UI-only. Users with API/SOQL access and appropriate FLS can still read values directly. |
| Access control | Restricted to System Administrator profile. A Permission Set approach would allow more granular assignment. |
| Audit log retention | Master-Detail relationship means audit logs are deleted if the parent Account is deleted. Convert to Lookup if audit history must survive account deletion. |
