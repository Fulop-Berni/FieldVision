# FEAT-001 — Email notifications

| | |
|--|--|
| **Category** | Feature (FEAT) |
| **Priority** | High |
| **Status** | Open |
| **Affected component** | `apps/api/src/notifications/*`, new `apps/api/src/email/*` |

## Description

`NotificationsService` currently only writes an in-app notification
row (`Notification` entity). If the user never opens the web app,
they receive **no communication** about new task assignments or
invites.

## Rationale / Impact

Worker invites (and the password reset in
[SEC-003](./SEC-003-jelszo-helyreallitas.md)) clearly need to flow
over email. With operations, a worker may otherwise wait days before
noticing a new assignment.

## Proposed solution

1. **Email sender abstraction:**
   ```ts
   interface EmailSender {
     send(to: string, template: EmailTemplate, ctx: Record<string, unknown>): Promise<void>;
   }
   ```
2. **Adapters:**
   - `ResendEmailSender` (Resend API),
   - `SmtpEmailSender` (nodemailer-based, generic SMTP),
   - `ConsoleEmailSender` (development).
3. **Templates** (HTML + plain-text fallback):
   - `worker-invite` — invite send-out
   - `password-reset` — see [SEC-003](./SEC-003-jelszo-helyreallitas.md)
   - `operation-assigned` — new operation
   - `account-deleted` — see [SEC-007](./SEC-007-gdpr-fiok-torlés.md)
4. `NotificationsService.create()` optionally sends the corresponding
   email.
5. Per-user setting: `User.emailNotifications: bool` — default
   `true`, togglable on the profile page.

## Acceptance criteria

- [ ] `EMAIL_PROVIDER` env var (`resend`, `smtp`, `console`).
- [ ] 4 templates (HTML + text, Hungarian copy).
- [ ] Worker receives an email when assigned an operation.
- [ ] Setting is togglable on the profile page.
- [ ] Unit test with a mocked sender.

## Affected files

- `apps/api/src/email/email.module.ts` (new)
- `apps/api/src/email/email.service.ts` (new)
- `apps/api/src/email/templates/*.html` (new)
- `apps/api/src/notifications/notifications.service.ts`

## Related issues

- [FEAT-002](./FEAT-002-push-notifications.md)
- [SEC-003](./SEC-003-jelszo-helyreallitas.md)
