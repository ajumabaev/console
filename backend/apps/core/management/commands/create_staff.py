from django.core.management.base import BaseCommand, CommandError

from apps.core.models import User

ROLES = ("owner", "starpay", "bitz")


class Command(BaseCommand):
    help = "Create or update an ops staff login. Example: manage.py create_staff --login admin --password admin --role owner"

    def add_arguments(self, parser):
        parser.add_argument("--login", required=True)
        parser.add_argument("--password", required=True)
        parser.add_argument("--role", required=True, choices=ROLES)
        parser.add_argument("--first-name", default="")
        parser.add_argument("--last-name", default="")

    def handle(self, *args, **options):
        login = (options["login"] or "").strip()
        password = options["password"] or ""
        role = options["role"]
        if not login or not password:
            raise CommandError("login and password are required")
        if role not in ROLES:
            raise CommandError("role must be owner, starpay, or bitz")
        if role == User.OpsRole.STARPAY:
            raise CommandError("StarPay partners are created in the StarPay admin")

        first_name = (options["first_name"] or "").strip()
        last_name = (options["last_name"] or "").strip()
        user = User.objects.filter(phone=login).first()
        if user is None:
            user = User.objects.create_user(
                phone=login,
                password=password,
                ops_role=role,
                phone_verified=True,
                first_name=first_name,
                last_name=last_name,
            )
            self.stdout.write(self.style.SUCCESS(f"Created staff {login} ({role})"))
            return

        user.ops_role = role
        user.is_active = True
        user.phone_verified = True
        user.first_name = first_name
        user.last_name = last_name
        user.set_password(password)
        user.save(
            update_fields=[
                "ops_role",
                "is_active",
                "phone_verified",
                "password",
                "first_name",
                "last_name",
            ]
        )
        self.stdout.write(self.style.SUCCESS(f"Updated staff {login} ({role})"))
