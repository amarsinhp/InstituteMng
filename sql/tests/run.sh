#!/bin/sh
# LOCAL TEST ONLY. Needs PostgreSQL 15+ on this computer. Never points to Supabase.
# Builds an empty database from the repo's own files, then runs the access test.
set -e
cd "$(dirname "$0")/../.."
DB=${DB:-institute_access_test}
export PGOPTIONS='--client-min-messages=warning'
Q="psql -X -q -v ON_ERROR_STOP=1"
$Q -d postgres -c "DROP DATABASE IF EXISTS $DB" -c "CREATE DATABASE $DB"
$Q -d $DB -f sql/tests/setup_local.sql
for f in supabase/migrations/*.sql; do
    # One old migration links a fixed login to a fixed institute. Create both, as on the live database.
    case $f in *20260103202430*) $Q -d $DB -c "INSERT INTO auth.users (id) VALUES ('d6b762aa-eca7-41a8-a63c-cd0c7af7bc96')" \
      -c "INSERT INTO organizations (id,name,owner_name,email,phone,subscription_status) VALUES ('fad57245-9d89-4da2-9f7e-fc44fdb77232','First','x','first@test.local','0','approved')";; esac
    $Q -d $DB -f "$f"
done
$Q -d $DB -f sql/01_security.sql
$Q -d $DB -f sql/02_check_before_foundation.sql
$Q -d $DB -1 -f sql/03_new_roles.sql
$Q -d $DB -f sql/04_foundation.sql
$Q -d $DB -f sql/04_foundation.sql   # second run must also work
$Q -d $DB -f sql/05_check_after.sql
$Q -d $DB -f sql/06_platform.sql
$Q -d $DB -f sql/06_platform.sql
$Q -d $DB -f sql/07_check_after_platform.sql
$Q -d $DB -f sql/09_exams.sql
$Q -d $DB -f sql/09_exams.sql
$Q -d $DB -f sql/10_check_after_exams.sql
$Q -d $DB -f sql/11_admin_portal.sql
$Q -d $DB -f sql/11_admin_portal.sql
$Q -d $DB -f sql/12_check_after_admin.sql
$Q -d $DB -f sql/13_website_templates.sql
$Q -d $DB -f sql/13_website_templates.sql
$Q -d $DB -f sql/08_private_photos.sql
$Q -d $DB -f sql/08_private_photos.sql
# To prove the test can fail:  BREAK="DROP POLICY ..." sh sql/tests/run.sh
[ -z "$BREAK" ] || $Q -d $DB -c "$BREAK"
$Q -d $DB -f sql/tests/access_test.sql | grep -v -e "^ t *$" -e "^---$" -e "^ *$" -e "^(1 row)$"
