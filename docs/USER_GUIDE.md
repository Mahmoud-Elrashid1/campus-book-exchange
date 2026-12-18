# Campus Book Exchange — User Guide

## Students

### Create an account and sign in

1. Select **Join the shelf** and enter your name, campus email, phone number, and password.
2. Registration creates a student account. Sign in with the same email and password on later visits.
3. Use **Sign out** when you finish on a shared device.

Administrators grant admin access to an existing account. Registration does not let a user choose the administrator role.

### Find a book

1. Open **Browse**.
2. Search by title, author, or ISBN. Use course, condition, price, and sort controls to narrow the shelf.
3. Open a book to see its description, seller, condition, and price.
4. Sign in and send an inquiry if the book is available and belongs to another student.

### Add and manage your book

1. Sign in and open **My Shelf**.
2. Choose **Add and list a book** and enter the title, condition, price, and description. Author, course, and ISBN can be provided when known.
3. Optionally select a JPG, PNG, or WebP cover photo within the size shown by the form.
4. Submit the listing. It enters the review queue and will not appear in public browse until an administrator approves it.
5. From **My Shelf**, edit your book details or remove your own listing. Changes to the book details may require approval again. Availability status can be changed after approval.

### Update your profile and check messages

- Open **Profile** to update your name, phone number, and optional profile picture.
- Open **Inbox** to see inquiries you sent and received. Each message includes the book and available participant contact details so you can coordinate directly.
- Your inbox is private to your own account. Administrators can moderate inquiries but cannot use the student inbox route to impersonate a user.

## Administrators

### Add or edit catalog books

1. Sign in with an administrator account and open **Books**.
2. Choose **Add a book** to create a catalog listing directly. Add book information and an optional cover image.
3. Use the Books page to edit details, change available/sold/hidden status, or delete a listing.

Admin-created books are available immediately. Student submissions require review first.

### Review student listings

1. Open the Admin **Desk** or moderation view.
2. Find a pending listing and inspect its details and photo.
3. Choose **Approve** to publish it, or **Decline** and provide a reason.

### Manage accounts and inquiries

- In **Accounts**, change a registered teammate's role to Admin when needed. Each administrator keeps their own login credentials.
- Suspend or restore accounts when necessary. Account deletion may be blocked while the account is referenced by listings or inquiries; this protects exchange history.
- In **Messages**, review inquiries and remove inappropriate or unwanted messages.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| The shelf says it cannot load | Check the internet connection and retry. If it continues, the API or database may be unavailable; the frontend does not substitute demo books. |
| Sign-in says credentials are incorrect | Check the email spelling and password. Passwords are case-sensitive. Ask an existing administrator to verify the account is active. |
| A submitted book is not public | Student listings remain private while pending; an administrator must approve them. |
| Image upload fails | Check Cloudinary backend configuration, preset mode, supported image type, and the form's file-size limit. |
| An admin page is unavailable | Confirm the signed-in account has the Admin role and is not suspended. |
| A message's contact link does not open | Check that the account has a valid email or phone number and that the device has a mail or phone app configured. |

For service setup and API details, see [Project Documentation](PROJECT_DOCUMENTATION.md) and [Backend Operations](../backend/README.md).
