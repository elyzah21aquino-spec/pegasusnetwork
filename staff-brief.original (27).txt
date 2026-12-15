# ⚡ PEGASUSPVP — ULTIMATE STAFF TEAM SYSTEM OVERHAUL
## PREMIUM GLASSMORPHISM • MINECRAFT SKINS • STAFF MANAGEMENT • APPLICATIONS • SUPABASE INTEGRATION

You are an elite senior full-stack developer, UI/UX designer, Minecraft network developer, database architect, and security engineer.

Your mission is to transform the existing **PEGASUSPVP Staff Team system** into a premium, fully functional staff management and recruitment platform.

I will provide the existing reference files, including the staff HTML, JavaScript modules, and CSS files.

**IMPORTANT: DO NOT START CODING UNTIL YOU HAVE INSPECTED THE PROVIDED FILES.**

First understand how the existing system works, how staff members are loaded, how roles are assigned, how applications are submitted, and how Minecraft skin characters are displayed.

Use the existing implementation as a functional reference. Do not blindly copy CrownPVP branding or assume that functionality exists when it is not present in the supplied source files.

---

# 1. FIRST: STUDY THE EXISTING FILES

Inspect all provided files, especially:

- `staff.html`
- `js/staff.js`
- `js/staff-apply.js`
- `js/net.js`
- `js/config.js`
- `js/app.js`
- `js/forms-core.js`
- `css/mono.css`

Identify:

- How the staff roster is generated.
- How player usernames are retrieved.
- How staff ranks and permissions work.
- How staff members are added or removed.
- How application submissions work.
- How application status is displayed.
- How Minecraft skin rendering works.
- How login and registration are handled.
- How the existing database and authentication integrations work.

Do not remove useful functionality from the reference system.

If a referenced dependency is missing, identify it instead of inventing its implementation.

# 2. COMPLETE PEGASUSPVP REBRANDING

Replace every CrownPVP reference with PEGASUSPVP.

Use the following:

**Network:** PEGASUSPVP  
**Server IP:** `play.pegasuspvp.net`  
**Website:** PegasusPvP

Preserve the existing website's navigation, authentication, footer, shared components, and working integrations.

The Staff Team must remain a separate page:

`staff.html`

The homepage Staff navigation item must link to this page.

# 3. PREMIUM VISUAL DESIGN

Completely upgrade the visual presentation.

Design inspiration:
- Premium MMORPG websites.
- Modern gaming dashboards.
- High-end glassmorphism interfaces.
- Premium Minecraft network websites.

Visual direction:

- Cinematic dark background.
- Frosted glass panels.
- Transparent layered surfaces.
- Subtle backdrop blur.
- Metallic borders.
- Soft purple, silver, and gold highlights.
- Beautiful ambient lighting.
- Smooth transitions.
- Elegant typography.
- Strong visual hierarchy.

Do not make the interface look like a generic admin dashboard.

The result must look like an official, professionally designed Minecraft network website.

# 4. STAFF TEAM STRUCTURE

Create separate, well-organized sections for:

**LEADERSHIP**
- Owner
- Developer

**MANAGEMENT**
- Manager
- Administrator

**MODERATION**
- Moderator
- Helper

**MEDIA**
- Media Team

IMPORTANT EXISTING STAFF ASSIGNMENTS:

Owner:
`Makemenicer`

Developer:
`Raizukennn`

Remove Co-Owner completely.

Do not add fake staff members or invent usernames.

Display only actual staff members assigned to the respective roles.

# 5. MINECRAFT SKIN CHARACTER SYSTEM

This is extremely important.

Every staff profile should display a Minecraft character using the player's actual Minecraft skin.

Requirements:

- Full-body Minecraft character rendering.
- Correct skin resolution.
- Proper head, body, arms, and legs.
- Consistent character dimensions.
- Centered positioning.
- Smooth hover effects.
- Role-colored lighting.
- No overlapping usernames.
- No characters covering profile information.
- No stretched or distorted skins.
- Responsive positioning for desktop and mobile.

Use the player's actual Minecraft username to retrieve the skin.

Inspect and repair the existing skin-rendering implementation instead of replacing it with another untested implementation.

Add:
- Loading placeholders.
- Image error handling.
- Fallback character rendering.
- Safe handling for unavailable Minecraft profiles.

Make sure the Owner and Developer characters are displayed properly.

# 6. DYNAMIC STAFF MANAGEMENT

Build a proper staff management system.

Only authorized Owner or users with the appropriate management permission can access the management interface.

Features:

- Add a staff member.
- Assign a staff role.
- Change a staff member's role.
- Set a custom position title.
- Remove a staff member.
- View staff account information.
- Update staff profile details.

Use authenticated website accounts.

Do not allow ordinary players to modify staff roles.

Protect sensitive leadership permissions. Regular managers must not be able to promote themselves or grant Owner permissions.

Remove the Co-Owner role from all management options.

# 7. STAFF APPLICATION SYSTEM

Create a premium recruitment section.

Application positions:

- Helper
- Moderator
- Administrator
- Media

Only logged-in users can submit applications.

Include the following application fields:

**01 — Identity & Availability**
- Minecraft Username (IGN)
- Discord Username
- Position Applying For
- Age Range
- Time Zone
- Weekly Availability
- Working Microphone and Voice Chat?
- Ability to Record Cheaters or Capture Gameplay Proof

**02 — Background**
- Have you ever been banned or punished on PegasusPvP or another server?
- Explain your punishment history honestly.

**03 — Application Questions**

1. Why are you applying for this role, and what would you aim to accomplish in your first month?

2. What experience would help you in this role? Describe one specific example, what you personally did, and how it turned out.

3. Which days and times can you reliably commit to PegasusPvP?

4. A player reports a problem, but you only have one side of the story. What would you check first?

5. A close friend asks you to make an exception for them. How would you handle it?

6. You make a mistake in your role that affects players or the team. What would you do?

Include a required confirmation checkbox.

Validate the form properly and prevent duplicate or incomplete submissions.

# 8. APPLICATION MANAGEMENT

Create a private application management panel for authorized management members.

Administrators with the correct permission should be able to:

- View applications.
- Read complete answers.
- Search applicants.
- Filter by position.
- Approve applications.
- Reject applications.
- Request an interview.
- Add private staff notes.
- Review previous decisions.

Application statuses:

- Pending
- Under Review
- Interview Requested
- Accepted
- Rejected

Only authorized management members can see private application information.

Players must only see their own application records.

# 9. PLAYER NOTIFICATIONS

Connect staff application decisions to the existing PEGASUSPVP notification center.

When a staff member reviews an application, notify the applicant.

Examples:

**Application Accepted**
Your application for Moderator has been accepted. Welcome to the PegasusPvP staff team!

**Application Rejected**
Thank you for applying. Unfortunately, your application was not accepted at this time.

**Interview Requested**
Your application has been shortlisted. Please check your messages for the next steps.

Players must be logged in to view private notifications.

Use the existing glass-style notification design.

# 10. SUPABASE INTEGRATION

Use the existing PegasusPvP Supabase project and authentication system.

IMPORTANT:

- Do not replace the existing Supabase project.
- Do not overwrite existing authentication.
- Do not break existing tables or working website features.
- Reuse the existing Supabase client and session.
- Inspect the current schema before proposing database changes.
- Do not expose Supabase service-role keys in frontend JavaScript.
- Never trust frontend-only permission checks.

Use proper Row Level Security (RLS).

Recommended data structures, subject to inspection of existing tables:

- `staff_members`
- `staff_applications`
- `staff_application_notes`
- `staff_permissions`
- `notifications`

Enforce:

- Only authorized management can modify staff roles.
- Only authorized management can review applications.
- Players can submit their own applications.
- Players can view only their own application status.
- Private management notes are never visible to applicants.
- Unauthorized users cannot promote themselves.

Use secure server-side authorization for privileged actions.

# 11. PERFORMANCE AND RESPONSIVENESS

The system must:

- Work on desktop.
- Work on mobile.
- Load staff profiles efficiently.
- Avoid unnecessary repeated database requests.
- Handle missing profile pictures and skins.
- Avoid layout shifts.
- Use accessible buttons and forms.
- Provide meaningful loading and error states.

Do not add unnecessary libraries or huge animation packages.

# 12. FINAL QUALITY REQUIREMENTS

Before completing the project:

1. Inspect every supplied source file.
2. Understand existing dependencies.
3. Preserve working functionality.
4. Build the new PegasusPvP staff system.
5. Fix the Minecraft skin rendering bug.
6. Validate all JavaScript.
7. Check all page links.
8. Check desktop and mobile layouts.
9. Verify access control and Supabase RLS requirements.
10. Provide all modified files.

DELIVERABLES:

- Complete updated `staff.html`.
- All modified JavaScript modules.
- All modified CSS files.
- Any required database migrations.
- Supabase RLS policies.
- Setup instructions.
- A list of changes made.

**DO NOT RETURN A MOCKUP. DO NOT RETURN AN INCOMPLETE DEMO.**

Build the actual functional system using the files I provide.

Do not fabricate successful database connections or pretend that features work when the backend is not configured.

The final result must feel like a premium, professional staff platform belonging to a major Minecraft network.

# FINAL BRAND DIRECTION

**PEGASUSPVP — STAFF TEAM**

A professional team. A competitive community. A better Minecraft PvP experience.

Make the design outstanding, the code maintainable, and the permission system secure.