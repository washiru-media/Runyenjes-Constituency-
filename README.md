# Runyenjes Constituency Portal

A responsive constituency information website with a separate staff portal and online bursary application/tracking workflow.

## Project structure

- `index.html` — public website
- `admin.htm` — separate staff sign-in page
- `admin-dashboard.html` — protected administration dashboard
- `assets/css/styles.css` — responsive visual system
- `assets/js/config.js` — Supabase public project configuration
- `assets/js/public.js` — bursary application and tracking
- `assets/js/admin-login.js` — staff authentication and role check
- `assets/js/admin.js` — application review and bursary settings
- `supabase/schema.sql` — database tables, RLS and private document bucket
- `vercel.json` — deployment headers

## 1. Supabase setup

1. Create a new Supabase project.
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. In **Project Settings → API**, copy the Project URL and anon/publishable key.
4. Add them to `assets/js/config.js`:
   - `supabaseUrl`
   - `supabaseAnonKey`
5. Do not use the `service_role` or secret key in browser code.

## 2. Create the first Super Administrator

1. In Supabase **Authentication → Users**, create the first admin user with a strong password.
2. Copy the user's UUID.
3. Run this SQL, replacing the UUID and name:

```sql
insert into public.staff_profiles(user_id, full_name, role, is_active)
values ('PASTE-AUTH-USER-UUID', 'Super Administrator', 'super_admin', true);
```

4. Sign in at `/admin.htm`.

## 3. Add staff accounts

Create each staff account in Supabase Authentication, then assign a role in `staff_profiles` using the Super Administrator's secure SQL session. Supported roles:

- `super_admin`
- `bursary_officer`
- `editor`
- `viewer`

The current starter grants staff a common staff-level data scope. Before production, implement finer-grained permissions for each role and a server-side staff provisioning function. Never expose a service-role key in the browser.

## 4. Deploy to Vercel

1. Upload/extract this project into a GitHub repository.
2. Import that repository into Vercel.
3. Framework preset: **Other**; build command: none; output directory: `.`.
4. Deploy.
5. Add your final domain to Supabase Authentication URL configuration if using password recovery or email links.

## 5. Configure bursary dates and instructions

Sign in as Super Administrator and open **Bursary settings**. Set:
- Programme title
- Open/closed switch
- Opening date and time
- Closing date and time
- Public instructions

The public page displays the instructions and disables submission outside the active period.

## 6. Important production launch requirements

This package is a functional starter foundation, not a completed government procurement/security certification. Before collecting real applicant information:

- Replace direct anonymous database submissions with a Supabase Edge Function or trusted backend that validates all fields, checks the bursary window server-side, rate-limits requests, applies CAPTCHA/anti-bot protection and performs safe file upload orchestration.
- Add file upload authorization tied to a server-created application ID. The current starter's public Storage insert policy is intentionally simple for development and must be tightened before launch.
- Add audit logging for every staff review, approval, rejection, award amount change and staff-role change.
- Implement role-specific permissions and server-side staff creation. The dashboard currently provides a basic role gate; it is not a complete fine-grained RBAC implementation.
- Confirm the correct ward list and constituency administrative details with the official office. The ward options in the demo are placeholders and must be verified before launch.
- Add verified office address, phone, email, official logo, approved photos, official notices and bursary eligibility rules.
- Publish a privacy notice, data retention schedule, applicant consent wording and contact for data-subject requests. Ensure compliance with Kenya's Data Protection Act and applicable ODPC guidance.
- Set a retention/deletion policy for unsuccessful applications and uploaded identity/education documents.
- Test access policies using separate anonymous, staff and administrator accounts before production.
- Configure backups, monitoring, incident response and account MFA for privileged users.

## 7. Current bursary fields

Applicant identity and contacts, ward and village, institution, education level, year/class, admission number, guardian details, explanation of need and supporting documents. Expand or adjust the fields to match the officially approved bursary form before launch.

## 8. Branding and content

The current RC monogram is a temporary text mark, not an official emblem. Replace it with an authorised logo only after approval. Hero and project art use abstract CSS placeholders; add licensed or approved local imagery.

## 9. Notes

- The public website does not expose a staff login form. Staff access is available at `/admin.htm`.
- Public visitors cannot query the full application table under the included RLS policies.
- Application tracking returns only status and submission date, matching the supplied reference and phone.
- Use a dedicated production Supabase project and test the complete workflow before publishing.


## Website content management upgrade

For the existing Supabase project, run `supabase/website_content_migration.sql` in the Supabase SQL Editor before deploying this upgrade. It adds announcement photo support, creates the public `website-media` image bucket, and restricts website content publishing and media uploads to active `editor` and `super_admin` staff roles.

After deployment, sign in at `/admin.htm`, open **Website content**, and create/edit/publish project updates and news announcements. Each item can have a JPG, PNG or WebP photo (maximum 10 MB). Unpublished items remain hidden from the public website.

Keep the existing `assets/js/config.js` in the GitHub repository when extracting the upgrade ZIP; it contains the project's Supabase URL and public anon key. The new code uses `website-media` as the default media bucket name, so no config change is required. Never add a Supabase service-role key to browser code.

The public **Stay connected with Runyenjes** links open WhatsApp chat with +254745710428, the supplied Facebook page, and a new email addressed to mediake2023@gmail.com.
