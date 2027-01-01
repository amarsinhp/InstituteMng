-- LOCAL TEST ONLY. Two institutes (A and B), every role. Stops with an error if any check fails.
CREATE TABLE t_result (n SERIAL, name TEXT, want TEXT, got TEXT, ok BOOLEAN);
-- Runs one statement as a logged-in user. Gives: first value, number of changed rows, or REFUSED.
CREATE FUNCTION t_as(_uid UUID, _sql TEXT) RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE _out TEXT; _rows BIGINT;
BEGIN
    PERFORM set_config('request.jwt.claims', CASE WHEN _uid IS NULL THEN '{"role":"anon"}' ELSE json_build_object('sub', _uid, 'role', 'authenticated',
        'email', (SELECT email FROM auth.users WHERE id = _uid))::text END, true);
    BEGIN
        IF _uid IS NULL THEN SET LOCAL ROLE anon; ELSE SET LOCAL ROLE authenticated; END IF;
        IF _sql ~* '^\s*select' THEN EXECUTE _sql INTO _out; ELSE EXECUTE _sql; GET DIAGNOSTICS _rows = ROW_COUNT; _out := _rows::text; END IF;
        RESET ROLE;
    EXCEPTION
        WHEN insufficient_privilege THEN _out := 'REFUSED';
        WHEN foreign_key_violation THEN _out := 'REFUSED';
        WHEN raise_exception THEN _out := 'REFUSED';
        WHEN check_violation THEN _out := 'REFUSED';
    END;
    PERFORM set_config('request.jwt.claims', '', true);
    RETURN _out;
END $$;
CREATE FUNCTION t(_name TEXT, _uid UUID, _sql TEXT, _want TEXT) RETURNS VOID LANGUAGE plpgsql AS $$
DECLARE _got TEXT := t_as(_uid, _sql);
BEGIN INSERT INTO t_result (name, want, got, ok) VALUES (_name, _want, _got, _got IS NOT DISTINCT FROM _want); END $$;
CREATE FUNCTION u(_n INT) RETURNS UUID LANGUAGE sql IMMUTABLE AS $$ SELECT ('00000000-0000-0000-0000-' || lpad(_n::text, 12, '0'))::uuid $$;

-- Logins: A = 11 owner, 12 manager, 13 staff, 14 teacher, 15 student, 16 parent, 17 no role. B = 21..26 the same. 1 = platform owner.
INSERT INTO auth.users (id, email) SELECT u(n), 'u' || n || '@test.local' FROM unnest(ARRAY[1,11,12,13,14,15,16,17,21,22,23,24,25,26]) n;
INSERT INTO organizations (id, name, owner_name, email, phone, subscription_status, max_students) VALUES
  (u(100), 'Institute A', 'A', 'a@test.local', '1', 'approved', 4), (u(200), 'Institute B', 'B', 'b@test.local', '2', 'approved', 50);
UPDATE profiles SET organization_id = u(100) WHERE id IN (u(11),u(12),u(13),u(14),u(15),u(16));
UPDATE profiles SET organization_id = u(200) WHERE id IN (u(21),u(22),u(23),u(24),u(25),u(26));
INSERT INTO user_roles (user_id, organization_id, role) VALUES (u(1), NULL, 'super_admin'),
  (u(11),u(100),'org_admin'),(u(12),u(100),'manager'),(u(13),u(100),'staff'),(u(14),u(100),'teacher'),(u(15),u(100),'student'),(u(16),u(100),'parent'),
  (u(21),u(200),'org_admin'),(u(22),u(200),'manager'),(u(23),u(200),'staff'),(u(24),u(200),'teacher'),(u(25),u(200),'student'),(u(26),u(200),'parent');
INSERT INTO branches (id, organization_id, name, is_main) VALUES (u(110),u(100),'Main A',true),(u(210),u(200),'Main B',true);
INSERT INTO courses (id, organization_id, name, fee_amount) VALUES (u(120),u(100),'Course A',5000),(u(220),u(200),'Course B',4000);
INSERT INTO batches (id, organization_id, branch_id, course_id, name, capacity) VALUES
  (u(130),u(100),u(110),u(120),'A morning',2),(u(131),u(100),u(110),u(120),'A evening',10),(u(230),u(200),u(210),u(220),'B morning',10);
INSERT INTO batch_teachers (organization_id, batch_id, user_id) VALUES (u(100),u(130),u(14)),(u(200),u(230),u(24));
-- A students: 141 (login 15, child of parent 16), 142 (child of 16), 143 (no link). B student: 241.
INSERT INTO students (id, organization_id, user_id) VALUES (u(141),u(100),u(15)),(u(142),u(100),NULL),(u(143),u(100),NULL),(u(241),u(200),u(25));
INSERT INTO enrollments (organization_id, student_id, batch_id) VALUES (u(100),u(141),u(130)),(u(100),u(142),u(131)),(u(100),u(143),u(131)),(u(100),u(141),u(131)),(u(200),u(241),u(230));
INSERT INTO guardians (id, organization_id, full_name, mobile, user_id) VALUES (u(150),u(100),'Parent A','9',u(16)),(u(250),u(200),'Parent B','8',u(26));
INSERT INTO guardian_students (organization_id, guardian_id, student_id) VALUES (u(100),u(150),u(141)),(u(100),u(150),u(142)),(u(200),u(250),u(241));
INSERT INTO fee_types (id, organization_id, name, default_amount) VALUES (u(160),u(100),'Fee A',5000),(u(260),u(200),'Fee B',4000);
INSERT INTO fees (id, organization_id, student_id, fee_type_id, amount, due_date, notes) VALUES
  (u(161),u(100),u(141),u(160),5000,CURRENT_DATE,'office note'),(u(162),u(100),u(143),u(160),5000,CURRENT_DATE,NULL),(u(261),u(200),u(241),u(260),4000,CURRENT_DATE,NULL);
INSERT INTO payments (organization_id, fee_id, student_id, amount, receipt_number) VALUES (u(100),u(161),u(141),2000,'R1'),(u(200),u(261),u(241),1000,'R1');
INSERT INTO attendance (organization_id, student_id, batch_id, date, status) VALUES (u(100),u(141),u(130),CURRENT_DATE-1,'present'),(u(100),u(143),u(131),CURRENT_DATE-1,'absent'),(u(200),u(241),u(230),CURRENT_DATE-1,'present');
INSERT INTO inquiries (organization_id, inquiry_number) VALUES (u(100),''),(u(200),'');

-- 2. Adding data into B, or linking A with B
SELECT t('A owner adds course in B', u(11), format('INSERT INTO courses (organization_id,name) VALUES (%L,''x'')', u(200)), 'REFUSED');
SELECT t('A staff adds student in B', u(13), format('INSERT INTO students (organization_id) VALUES (%L)', u(200)), 'REFUSED');
SELECT t('A staff enrols B student', u(13), format('INSERT INTO enrollments (organization_id,student_id,batch_id) VALUES (%L,%L,%L)', u(100),u(241),u(131)), 'REFUSED');
SELECT t('A manager makes batch on B course', u(12), format('INSERT INTO batches (organization_id,course_id,name) VALUES (%L,%L,''x'')', u(100),u(220)), 'REFUSED');
SELECT t('A staff links guardian to B student', u(13), format('INSERT INTO guardian_students (organization_id,guardian_id,student_id) VALUES (%L,%L,%L)', u(100),u(150),u(241)), 'REFUSED');
SELECT t('A staff marks B student attendance', u(13), format('INSERT INTO attendance (organization_id,student_id) VALUES (%L,%L)', u(100),u(241)), 'REFUSED');
SELECT t('A staff adds fee to B student', u(13), format('INSERT INTO fees (organization_id,student_id,fee_type_id,amount,due_date) VALUES (%L,%L,%L,1,CURRENT_DATE)', u(100),u(241),u(160)), 'REFUSED');
SELECT t('A staff moves student to B', u(13), format('UPDATE students SET organization_id=%L WHERE id=%L', u(200),u(143)), 'REFUSED');

-- 3. Roles: nobody can raise himself
SELECT t('No-role user makes himself owner', u(17), format('INSERT INTO user_roles (user_id,organization_id,role) VALUES (%L,%L,''org_admin'')', u(17),u(100)), 'REFUSED');
SELECT t('Staff makes himself manager', u(13), format('INSERT INTO user_roles (user_id,organization_id,role) VALUES (%L,%L,''manager'')', u(13),u(100)), 'REFUSED');
SELECT t('Parent makes himself teacher', u(16), format('INSERT INTO user_roles (user_id,organization_id,role) VALUES (%L,%L,''teacher'')', u(16),u(100)), 'REFUSED');
SELECT t('Owner makes super admin', u(11), format('INSERT INTO user_roles (user_id,organization_id,role) VALUES (%L,%L,''super_admin'')', u(17),u(100)), 'REFUSED');
SELECT t('No-role user joins institute A', u(17), format('UPDATE profiles SET organization_id=%L WHERE id=%L', u(100),u(17)), 'REFUSED');
SELECT t('Teacher moves to institute B', u(14), format('UPDATE profiles SET organization_id=%L WHERE id=%L', u(200),u(14)), 'REFUSED');
SELECT t('Owner adds a teacher', u(11), format('INSERT INTO user_roles (user_id,organization_id,role) VALUES (%L,%L,''teacher'')', u(17),u(100)), '1');
SELECT t('Owner removes that teacher', u(11), format('DELETE FROM user_roles WHERE user_id=%L AND role=''teacher''', u(17)), '1');
SELECT t('Owner cannot remove himself', u(11), format('DELETE FROM user_roles WHERE user_id=%L', u(11)), '0');
SELECT t('Manager cannot remove a role', u(12), format('DELETE FROM user_roles WHERE user_id=%L', u(13)), '0');

-- 4. Teacher: own batch only (batch 130 has student 141)
SELECT t('Teacher sees own students only', u(14), 'SELECT string_agg(right(id::text,3), '','' ORDER BY id) FROM students', '141');
SELECT t('Teacher sees own batch only', u(14), 'SELECT string_agg(name, '','') FROM batches', 'A morning');
SELECT t('Teacher sees no fees', u(14), 'SELECT count(*) FROM fees', '0');
SELECT t('Teacher sees no payments', u(14), 'SELECT count(*) FROM payments', '0');
SELECT t('Teacher sees no enquiries', u(14), 'SELECT count(*) FROM inquiries', '0');
SELECT t('Teacher marks own batch', u(14), format('INSERT INTO attendance (organization_id,student_id,batch_id,status,marked_by) VALUES (%L,%L,%L,''present'',%L)', u(100),u(141),u(130),u(14)), '1');
SELECT t('Teacher corrects own batch', u(14), format('UPDATE attendance SET status=''late'', marked_by=%L WHERE batch_id=%L AND date=CURRENT_DATE', u(14),u(130)), '1');
SELECT t('Teacher marks another batch', u(14), format('INSERT INTO attendance (organization_id,student_id,batch_id,status,marked_by) VALUES (%L,%L,%L,''present'',%L)', u(100),u(143),u(131),u(14)), 'REFUSED');
SELECT t('Teacher marks without batch', u(14), format('INSERT INTO attendance (organization_id,student_id,status,marked_by) VALUES (%L,%L,''present'',%L)', u(100),u(141),u(14)), 'REFUSED');
SELECT t('Teacher changes a student', u(14), format('UPDATE students SET is_active=false WHERE id=%L', u(141)), '0');

-- 5. Student and parent
SELECT t('Student sees only himself', u(15), 'SELECT string_agg(right(id::text,3), '','' ORDER BY id) FROM students', '141');
SELECT t('Parent sees both children', u(16), 'SELECT string_agg(right(id::text,3), '','' ORDER BY id) FROM students', '141,142');
SELECT t('Parent sees dues', u(16), 'SELECT sum(due)::int FROM family_fees()', '3000');
SELECT t('Parent sees attendance', u(16), 'SELECT count(*) FROM family_attendance(CURRENT_DATE-7, CURRENT_DATE)', '2');
SELECT t('Parent cannot read office fee notes', u(16), 'SELECT count(*) FROM fees', '0');
SELECT t('Parent cannot list other users', u(16), 'SELECT count(*) FROM profiles', '1');
SELECT t('Parent cannot see guardians list', u(16), 'SELECT count(*) FROM guardians', '0');
SELECT t('Parent cannot change child', u(16), format('UPDATE students SET is_active=false WHERE id=%L', u(141)), '0');
SELECT t('Parent cannot link another child', u(16), format('INSERT INTO guardian_students (organization_id,guardian_id,student_id) VALUES (%L,%L,%L)', u(100),u(150),u(143)), 'REFUSED');
SELECT t('Visitor cannot call parent function', NULL, 'SELECT count(*) FROM family_fees()', 'REFUSED');
SELECT t('Staff cannot link a login to a child', u(13), format('UPDATE students SET user_id=%L WHERE id=%L', u(13),u(143)), 'REFUSED');
SELECT t('Parent of B sees only B child', u(26), 'SELECT string_agg(right(id::text,3), '','') FROM students', '241');

-- 6. Office work still works, limits hold
SELECT t('Staff sees all A students', u(13), 'SELECT count(*) FROM students', '3');
SELECT t('Staff admits student 4 of 4', u(13), format('INSERT INTO students (organization_id) VALUES (%L)', u(100)), '1');
SELECT t('Student 5 over the limit', u(13), format('INSERT INTO students (organization_id) VALUES (%L)', u(100)), 'REFUSED');
SELECT t('Owner raises own limit', u(11), format('UPDATE organizations SET max_students=9999 WHERE id=%L', u(100)), 'REFUSED');
SELECT t('Owner changes phone', u(11), format('UPDATE organizations SET phone=''5'' WHERE id=%L', u(100)), '1');
SELECT t('Platform owner raises limit', u(1), format('UPDATE organizations SET max_students=100 WHERE id=%L', u(100)), '1');
SELECT t('Batch: seat 2 of 2', u(13), format('INSERT INTO enrollments (organization_id,student_id,batch_id) VALUES (%L,%L,%L)', u(100),u(142),u(130)), '1');
SELECT t('Batch full', u(13), format('INSERT INTO enrollments (organization_id,student_id,batch_id) VALUES (%L,%L,%L)', u(100),u(143),u(130)), 'REFUSED');
SELECT t('Waiting list accepted', u(13), format('INSERT INTO enrollments (organization_id,student_id,batch_id,status) VALUES (%L,%L,%L,''waiting'')', u(100),u(143),u(130)), '1');
SELECT t('Two batches on one day', u(13), format('INSERT INTO attendance (organization_id,student_id,batch_id,date,status) VALUES (%L,%L,%L,CURRENT_DATE-1,''present'')', u(100),u(141),u(131)), '1');
SELECT t('Old attendance page (no batch) works', u(13), format('INSERT INTO attendance (organization_id,student_id,date,status) VALUES (%L,%L,CURRENT_DATE-3,''present'')', u(100),u(141)), '1');
SELECT t('Staff records payment', u(13), format('INSERT INTO payments (organization_id,fee_id,student_id,amount,receipt_number) VALUES (%L,%L,%L,100,''R2'')', u(100),u(161),u(141)), '1');
SELECT t('Payment on wrong student', u(13), format('INSERT INTO payments (organization_id,fee_id,student_id,amount,receipt_number) VALUES (%L,%L,%L,100,''R3'')', u(100),u(161),u(143)), 'REFUSED');
SELECT t('Nobody deletes a payment', u(11), 'DELETE FROM payments', '0');
SELECT t('Staff cannot add a course', u(13), format('INSERT INTO courses (organization_id,name) VALUES (%L,''x'')', u(100)), 'REFUSED');
SELECT t('Manager adds a course', u(12), format('INSERT INTO courses (organization_id,name) VALUES (%L,''x'')', u(100)), '1');
SELECT t('Owner reads activity log', u(11), 'SELECT count(*) > 0 FROM audit_logs WHERE table_name = ''payments''', 'true');
SELECT t('Owner cannot edit activity log', u(11), 'UPDATE audit_logs SET action = ''INSERT''', '0');
SELECT t('Owner cannot delete activity log', u(11), 'DELETE FROM audit_logs', '0');
SELECT t('Staff cannot write false log', u(13), format('INSERT INTO audit_logs (organization_id,user_id,action,table_name,record_id) VALUES (%L,%L,''DELETE'',''x'',%L)', u(100),u(13),u(1)), 'REFUSED');

-- 7. PLATFORM: website, web address, receipts, admission, screens
INSERT INTO storage.objects (bucket_id, name) VALUES ('student-photos', u(200)||'/b.jpg'), ('student-photos', u(100)||'/a.jpg'), ('student-photos', u(23)||'/old-b.jpg'), ('logos','b.png');
UPDATE students SET photo_url = 'https://x.supabase.co/storage/v1/object/public/student-photos/'||u(23)||'/old-b.jpg' WHERE id = u(241);
SELECT t('Owner cannot add an institute', u(11), 'SELECT create_institute(''{"name":"x","slug":"xyz"}'')', 'REFUSED');
SELECT t('Reserved web name refused', u(1), 'SELECT check_slug(''admin'')', 'reserved');
SELECT t('MS-CIT web name refused', u(1), 'SELECT check_slug(''mscit-pune'')', 'protected');
SELECT t('Name ending -app refused', u(1), 'SELECT check_slug(''ganesh-app'')', 'reserved');
SELECT t('Platform owner gives A a website', u(1), format('SELECT create_institute(%L)::text', jsonb_build_object('organization_id',u(100),'slug','inst-a','short_name','Inst A','courses',
   (SELECT jsonb_agg(jsonb_build_object('catalog_id',id,'fee',4500)) FROM course_catalog WHERE code IN ('ms-cit','ms-office')))::text), u(100)::text);
SELECT t('Same web name for B refused', u(1), format('SELECT create_institute(%L)', jsonb_build_object('organization_id',u(200),'slug','inst-a','short_name','B')::text), 'REFUSED');
SELECT t('Platform owner gives B a website', u(1), format('SELECT create_institute(%L)::text', jsonb_build_object('organization_id',u(200),'slug','inst-b','short_name','Inst B')::text), u(200)::text);
SELECT t('Not live: visitor gets name only', NULL, 'SELECT (get_public_site(''inst-a'') ? ''name'') AND NOT (get_public_site(''inst-a'') ? ''courses'')', 'true');
SELECT t('Not live: own office can preview', u(13), 'SELECT get_public_site(''inst-a'') ? ''courses''', 'true');
SELECT t('Not live: other institute cannot preview', u(21), 'SELECT get_public_site(''inst-a'') ? ''courses''', 'false');
SELECT t('Not live: enquiry closed', NULL, 'SELECT submit_enquiry(''inst-a'',''Test'',''9876543210'','''','''','''')', 'closed');
SELECT t('Owner cannot make himself live', u(11), 'UPDATE org_sites SET is_published=true', 'REFUSED');
SELECT t('Owner cannot change web name', u(11), 'UPDATE org_sites SET slug=''hello''', 'REFUSED');
SELECT t('Owner cannot call set live', u(11), format('SELECT set_institute_live(%L,true)', u(100)), 'REFUSED');
SELECT t('Owner changes own tagline only', u(11), 'UPDATE org_sites SET tagline=''Hello''', '1');
SELECT t('Staff cannot change website', u(13), 'UPDATE org_sites SET tagline=''x''', '0');
SELECT t('Teacher cannot change website', u(14), 'UPDATE org_sites SET tagline=''x''', '0');
SELECT t_as(u(1), format('SELECT set_institute_live(%L,true)', u(100)));
SELECT t('Live: visitor sees tagline', NULL, 'SELECT get_public_site(''inst-a'')->>''tagline''', 'Hello');
SELECT t('MS-CIT hidden till centre code is checked', NULL, 'SELECT string_agg(c->>''name'','','') FROM jsonb_array_elements(get_public_site(''inst-a'')->''courses'') c', 'MS Office');
SELECT t('Owner cannot approve own centre code', u(11), 'UPDATE courses SET center_code=''123'', center_code_ok=true WHERE name=''MS-CIT''', '1');
SELECT t('  still hidden', NULL, 'SELECT jsonb_array_length(get_public_site(''inst-a'')->''courses'')', '1');
SELECT t('Owner adds course named MS CIT by hand', u(11), format('INSERT INTO courses (organization_id,name,show_on_website,center_code_ok) VALUES (%L,''MS CIT special'',true,true)', u(100)), '1');
SELECT t('  also hidden', NULL, 'SELECT jsonb_array_length(get_public_site(''inst-a'')->''courses'')', '1');
SELECT t('Platform owner approves centre code', u(1), 'UPDATE courses SET center_code_ok=true WHERE name=''MS-CIT''', '1');
SELECT t('  now shown', NULL, 'SELECT jsonb_array_length(get_public_site(''inst-a'')->''courses'')', '2');
SELECT t('Public site has no private words', NULL, 'SELECT get_public_site(''inst-a'')::text ~* ''(email|owner|subscription|max_students|fee|center_code)''', 'false');
SELECT t('Visitor enquiry saved', NULL, 'SELECT submit_enquiry(''inst-a'',''Asha Patil'',''+91 98765 43210'',''Sarud'',''MS Office'',''Time?'')', 'ok');
SELECT t('Same number again: not saved twice', NULL, 'SELECT submit_enquiry(''inst-a'',''Asha'',''9876543210'','''','''','''')', 'ok');
SELECT t('Robot filled hidden box: not saved', NULL, 'SELECT submit_enquiry(''inst-a'',''Bot'',''9876543211'','''','''','''',''x'')', 'ok');
SELECT t('Wrong mobile refused', NULL, 'SELECT submit_enquiry(''inst-a'',''Bot'',''12345'','''','''','''')', 'mobile');
SELECT t('  one enquiry, in A', u(13), 'SELECT count(*) FROM inquiries WHERE source=''website''', '1');
SELECT t('  none in B', u(23), 'SELECT count(*) FROM inquiries WHERE source=''website''', '0');
SELECT t('Visitor cannot admit', NULL, 'SELECT admit_student(''{}'')', 'REFUSED');
SELECT t('Visitor cannot read sites table', NULL, 'SELECT count(*) FROM org_sites', 'REFUSED');
SELECT t('Visitor cannot read receipt counter', NULL, 'SELECT count(*) FROM receipt_counters', 'REFUSED');
SELECT t('Owner cannot read receipt counter', u(11), 'SELECT count(*) FROM receipt_counters', 'REFUSED');
-- receipts: fee 161 = 5000, already 2000 + 100
SELECT t('Paying more than due refused', u(13), format('INSERT INTO payments (organization_id,fee_id,student_id,amount,receipt_number) VALUES (%L,%L,%L,2901,''X'')', u(100),u(161),u(141)), 'REFUSED');
SELECT t('Zero payment refused', u(13), format('INSERT INTO payments (organization_id,fee_id,student_id,amount,receipt_number) VALUES (%L,%L,%L,0,''X'')', u(100),u(161),u(141)), 'REFUSED');
SELECT t('Payment takes the rest', u(13), format('INSERT INTO payments (organization_id,fee_id,student_id,amount,receipt_number) VALUES (%L,%L,%L,2900,''MY-OWN-NUMBER'')', u(100),u(161),u(141)), '1');
SELECT t('  number came from the database', u(13), 'SELECT receipt_number ~ ''^20\d\d-\d\d/00002$'' FROM payments WHERE amount=2900', 'true');
SELECT t('  fee became paid', u(13), format('SELECT status FROM fees WHERE id=%L', u(161)), 'paid');
SELECT t('Staff cannot cancel a receipt', u(13), 'SELECT cancel_payment((SELECT id FROM payments WHERE amount=2900),''wrong'')', 'REFUSED');
SELECT t('Cancel needs a reason', u(12), 'SELECT cancel_payment((SELECT id FROM payments WHERE amount=2900),'''')', 'REFUSED');
SELECT t('B owner cannot cancel A receipt', u(21), format('SELECT cancel_payment(%L,''wrong'')', (SELECT id FROM payments WHERE amount=2900)), 'REFUSED');
SELECT t_as(u(12), 'SELECT cancel_payment((SELECT id FROM payments WHERE amount=2900),''wrong amount'')');
SELECT t('  receipt still there, with reason', u(11), 'SELECT cancel_reason FROM payments WHERE amount=2900', 'wrong amount');
SELECT t('  fee is due again', u(13), format('SELECT status FROM fees WHERE id=%L', u(161)), 'partial');
SELECT t('  parent due is right again', u(16), 'SELECT sum(due)::int FROM family_fees()', '2900');
SELECT t('Owner cannot delete a fee with receipts', u(11), format('DELETE FROM fees WHERE id=%L', u(161)), 'REFUSED');
-- admission
SELECT t('Minor without consent refused', u(13), 'SELECT admit_student(''{"first_name":"Ravi","mobile":"9876500000"}'')', 'REFUSED');
SELECT t('Teacher cannot admit', u(14), 'SELECT admit_student(''{"first_name":"Ravi","mobile":"9876500000"}'')', 'REFUSED');
SELECT t('Admission into B batch refused', u(13), format('SELECT admit_student(%L)', jsonb_build_object('first_name','Ravi','mobile','9876500000','dob','1990-01-01','batch_id',u(230))::text), 'REFUSED');
SELECT t('  nothing half-saved', u(13), 'SELECT count(*) FROM students WHERE personal_info->>''first_name''=''Ravi''', '0');
SELECT t('Admission of B enquiry refused', u(13), format('SELECT admit_student(%L)', jsonb_build_object('first_name','Ravi','mobile','9876500000','dob','1990-01-01','enquiry_id',(SELECT id FROM inquiries WHERE organization_id=u(200) LIMIT 1))::text), 'REFUSED');
SELECT t('Full admission works', u(13), format('SELECT admit_student(%L)->>''receipt_no'' ~ ''/0000\d$''', jsonb_build_object('first_name','Ravi','last_name','More','mobile','9876500000','guardian_name','Sunil More','guardian_mobile','9876500001','consent',true,
   'batch_id',u(131),'fee_total',4500,'pay_now',1000,'instalments',3,'enquiry_id',(SELECT id FROM inquiries WHERE source='website' AND organization_id=u(100)))::text), 'true');
SELECT t('  four fee rows, total right', u(13), 'SELECT count(*)||'' ''||sum(f.amount)::int FROM fees f JOIN students s ON s.id=f.student_id WHERE s.personal_info->>''first_name''=''Ravi''', '4 4500');
SELECT t('  consent recorded', u(13), 'SELECT count(*) FROM guardian_students gs JOIN guardians g ON g.id=gs.guardian_id WHERE g.mobile=''9876500001'' AND gs.consent_given_at IS NOT NULL', '1');
SELECT t('  enquiry closed', u(13), 'SELECT status FROM inquiries WHERE source=''website''', 'admitted');
SELECT t('Same student again gives a warning', u(13), 'SELECT admit_student(''{"first_name":"ravi","mobile":"9876500000","dob":"1990-01-01"}'')->>''duplicate''', 'true');
-- screens show only the own institute
SELECT t('A search never shows B', u(13), 'SELECT (search_students('''',true)->>''total'')::int = (SELECT count(*) FROM students WHERE is_active)', 'true');
SELECT t('B search sees one', u(23), 'SELECT search_students('''',true)->>''total''', '1');
SELECT t('Teacher search sees own students', u(14), 'SELECT search_students('''',true)->>''total''', '2');
SELECT t('Teacher sees no fee list', u(14), 'SELECT fee_list('''',''all'')->>''total''', '0');
SELECT t('Teacher home shows own batch only', u(14), 'SELECT home_summary()->''batches''->0->>''name'' || jsonb_array_length(home_summary()->''batches'')', 'A morning1');
SELECT t('Teacher home shows no money', u(14), 'SELECT home_summary()->>''collected_today''', '0');
SELECT t('B home shows only B money', u(21), 'SELECT (home_summary()->>''collected_today'')::numeric::int', '1000');
SELECT t('A home shows today collection', u(13), 'SELECT (home_summary()->>''collected_today'')::numeric::int', '3100');
SELECT t('Teacher opens other batch sheet', u(14), format('SELECT batch_sheet(%L,CURRENT_DATE) IS NULL', u(131)), 'true');
SELECT t('Teacher saves own batch', u(14), format('SELECT save_attendance(%L,today_in(),%L)', u(130), jsonb_build_array(jsonb_build_object('id',u(141),'status','absent'))::text), '1');
SELECT t('  sending again changes nothing', u(14), format('SELECT save_attendance(%L,today_in(),%L)', u(130), jsonb_build_array(jsonb_build_object('id',u(141),'status','absent'))::text), '0');
SELECT t('Teacher saves other batch', u(14), format('SELECT save_attendance(%L,today_in(),''[]'')', u(131)), 'REFUSED');
SELECT t('Future attendance refused', u(13), format('SELECT save_attendance(%L,today_in()+1,''[]'')', u(131)), 'REFUSED');
SELECT t('B staff saves A batch', u(23), format('SELECT save_attendance(%L,today_in(),''[]'')', u(130)), 'REFUSED');
-- photos
SELECT t('A staff sees no B photo', u(13), 'SELECT string_agg(split_part(name,''/'',2),'','') FROM storage.objects WHERE bucket_id=''student-photos''', 'a.jpg');
SELECT t('B staff sees own new and old photo', u(23), 'SELECT count(*) FROM storage.objects WHERE bucket_id=''student-photos''', '2');
SELECT t('B student sees own photo', u(25), 'SELECT count(*) FROM storage.objects WHERE bucket_id=''student-photos''', '1');
SELECT t('Visitor sees no student photo', NULL, 'SELECT count(*) FROM storage.objects WHERE bucket_id=''student-photos''', 'REFUSED_OR_0');
UPDATE t_result SET ok = got IN ('0','REFUSED') WHERE want = 'REFUSED_OR_0';
SELECT t('A staff uploads into B folder', u(13), format('INSERT INTO storage.objects (bucket_id,name) VALUES (''student-photos'',%L)', u(200)||'/x.jpg'), 'REFUSED');
SELECT t('A staff uploads into own folder', u(13), format('INSERT INTO storage.objects (bucket_id,name) VALUES (''student-photos'',%L)', u(100)||'/x.jpg'), '1');
SELECT t('A owner puts website photo in B folder', u(11), format('INSERT INTO storage.objects (bucket_id,name) VALUES (''site-photos'',%L)', u(200)||'/x.jpg'), 'REFUSED');
SELECT t('A owner deletes B logo', u(11), 'DELETE FROM storage.objects WHERE bucket_id=''logos''', '0');
SELECT t('Request to join saved', NULL, 'SELECT request_institute(''New Inst'',''Owner'',''9876543299'','''','''','''')', 'ok');
SELECT t('Institute owner cannot read requests', u(11), 'SELECT count(*) FROM institute_requests', '0');
SELECT t('Platform owner reads requests', u(1), 'SELECT count(*) FROM institute_requests', '1');
SELECT t('Manager sees own team, no email', u(12), 'SELECT jsonb_array_length(team_list())||'' ''||(team_list()::text ~ ''@'')', '4 false');
SELECT t('Staff sees no team list', u(13), 'SELECT jsonb_array_length(team_list())', '0');
SELECT t('AI turn for a parent', u(16), 'SELECT take_ai_turn()', 'false');
SELECT t('AI turn for staff', u(13), 'SELECT take_ai_turn()', 'true');

-- 9. Exams and certificates
SELECT t('Staff sets exam for two', u(13), format('SELECT book_exams(%L, ARRAY[%L,%L]::uuid[], today_in(), ''10:00'', ''Lab'')', u(120),u(142),u(143)), '2');
SELECT t('  same again only moves the date', u(13), format('SELECT book_exams(%L, ARRAY[%L]::uuid[], today_in()-1, NULL, NULL)', u(120),u(142)), '1');
SELECT t('  two rows, not three', u(13), 'SELECT count(*) FROM exams', '2');
SELECT t('Staff sets exam for B student', u(13), format('SELECT book_exams(%L, ARRAY[%L]::uuid[], NULL, NULL, NULL)', u(120),u(241)), 'REFUSED');
SELECT t('Staff sets exam on B course', u(13), format('SELECT book_exams(%L, ARRAY[%L]::uuid[], NULL, NULL, NULL)', u(220),u(142)), 'REFUSED');
SELECT t('Teacher sets exam', u(14), format('SELECT book_exams(%L, ARRAY[%L]::uuid[], NULL, NULL, NULL)', u(120),u(141)), 'REFUSED');
SELECT t('Teacher adds exam directly', u(14), format('INSERT INTO exams (organization_id,student_id,course_id) VALUES (%L,%L,%L)', u(100),u(141),u(120)), 'REFUSED');
SELECT t('Parent sees no exam rows', u(16), 'SELECT count(*) FROM exams', '0');
SELECT t('Certificate before result', u(13), format('UPDATE exams SET received_on=today_in() WHERE student_id=%L', u(142)), 'REFUSED');
SELECT t('Pass saved', u(13), format('UPDATE exams SET result=''pass'', marks=''78'' WHERE student_id=%L', u(142)), '1');
SELECT t('Given before it came', u(13), format('UPDATE exams SET given_on=today_in(), given_to=''x'' WHERE student_id=%L', u(142)), 'REFUSED');
SELECT t('Certificate came', u(13), format('UPDATE exams SET received_on=today_in(), certificate_no=''C1'' WHERE student_id=%L', u(142)), '1');
SELECT t('Given to nobody', u(13), format('UPDATE exams SET given_on=today_in(), given_to='' '' WHERE student_id=%L', u(142)), 'REFUSED');
SELECT t('Given', u(13), format('UPDATE exams SET given_on=today_in(), given_to=''Self'' WHERE student_id=%L', u(142)), '1');
SELECT t('Passed student cannot be set again', u(13), format('SELECT book_exams(%L, ARRAY[%L]::uuid[], NULL, NULL, NULL)', u(120),u(142)), '0');
SELECT t('Failed', u(13), format('UPDATE exams SET result=''fail'' WHERE student_id=%L', u(143)), '1');
SELECT t('  needs a new date', u(13), 'SELECT exam_counts()->>''again''', '1');
SELECT t('  second try', u(13), format('SELECT book_exams(%L, ARRAY[%L]::uuid[], today_in()+5, NULL, NULL)', u(120),u(143)), '1');
SELECT t('  both tries stay', u(13), format('SELECT jsonb_array_length(exam_list(NULL,'''',30,0,%L)->''rows'')', u(143)), '2');
SELECT t('  nothing left to set again', u(13), 'SELECT exam_counts()->>''again''', '0');
SELECT t('Result before exam day', u(13), format('UPDATE exams SET result=''pass'' WHERE student_id=%L AND result=''waiting''', u(143)), 'REFUSED');
SELECT t('Exam moved to another student', u(13), format('UPDATE exams SET student_id=%L WHERE student_id=%L AND result=''waiting''', u(141),u(143)), 'REFUSED');
SELECT t('Owner cannot delete an exam', u(11), 'DELETE FROM exams', 'REFUSED');
SELECT t('B staff sets own exam', u(23), format('SELECT book_exams(%L, ARRAY[%L]::uuid[], today_in(), NULL, NULL)', u(220),u(241)), '1');
SELECT t('B list has only B', u(23), 'SELECT exam_list()->>''total''', '1');
SELECT t('A opens B batch for exam', u(13), format('SELECT exam_students(%L)::text', u(230)), '[]');
SELECT t('Changes are in the activity log', u(11), 'SELECT count(*) > 5 FROM audit_logs WHERE table_name=''exams''', 'true');

-- 10. Admin portal, and pausing an institute
SELECT t('Owner opens admin overview', u(11), 'SELECT admin_overview()::text', 'REFUSED');
SELECT t('Owner opens list of institutes', u(11), 'SELECT admin_institutes()::text', 'REFUSED');
SELECT t('Owner opens numbers of B', u(11), format('SELECT admin_institute_numbers(%L)::text', u(200)), 'REFUSED');
SELECT t('Visitor opens admin overview', NULL, 'SELECT admin_overview()::text', 'REFUSED');
SELECT t('Platform owner finds B', u(1), 'SELECT admin_institutes(''Institute B'')->>''total''', '1');
SELECT t('Platform owner sees numbers', u(1), format('SELECT admin_institute_numbers(%L)->>''students''', u(200)), '1');
SELECT t('Owner starts or pauses himself', u(21), format('UPDATE organizations SET subscription_status=''suspended'' WHERE id=%L', u(200)), 'REFUSED');
SELECT t('Platform owner pauses B', u(1), format('UPDATE organizations SET subscription_status=''suspended'' WHERE id=%L', u(200)), '1');
SELECT t('  B owner sees no students', u(21), 'SELECT count(*) FROM students', '0');
SELECT t('  B staff sees no fees', u(23), 'SELECT count(*) FROM fees', '0');
SELECT t('  B staff cannot add', u(23), format('INSERT INTO students (organization_id) VALUES (%L)', u(200)), 'REFUSED');
SELECT t('  B teacher sees no students', u(24), 'SELECT count(*) FROM students', '0');
SELECT t('  B parent sees no child', u(26), 'SELECT count(*) FROM students', '0');
SELECT t('  B owner is told it is paused', u(21), 'SELECT my_context()->>''status''', 'suspended');
SELECT t('  A works as before', u(13), 'SELECT count(*) > 0 FROM students', 'true');
SELECT t('Platform owner starts B again', u(1), format('UPDATE organizations SET subscription_status=''approved'' WHERE id=%L', u(200)), '1');
SELECT t('  B data is all there', u(21), 'SELECT count(*) > 0 FROM students', 'true');

-- 11. Website designs and AI set-up
SELECT t('Owner picks a design', u(11), format('UPDATE org_sites SET template=''poster'', highlights=''[{"en":"Notes"}]'' WHERE organization_id=%L', u(100)), '1');
SELECT t('Unknown design', u(11), format('UPDATE org_sites SET template=''x'' WHERE organization_id=%L', u(100)), 'REFUSED');
SELECT t('Facilities must be a list', u(11), format('UPDATE org_sites SET highlights=''{}'' WHERE organization_id=%L', u(100)), 'REFUSED');
SELECT t('Owner changes design of B', u(11), format('UPDATE org_sites SET template=''book'' WHERE organization_id=%L', u(200)), '0');
SELECT t('Staff changes design', u(13), format('UPDATE org_sites SET template=''book'' WHERE organization_id=%L', u(100)), '0');
SELECT t('Set-up AI, platform owner without institute', u(1), 'SELECT take_setup_ai_turn()', 'true');
SELECT t('Set-up AI, owner', u(11), 'SELECT take_setup_ai_turn()', 'true');
SELECT t('Set-up AI, staff cannot', u(13), 'SELECT take_setup_ai_turn()', 'false');
SELECT t('Set-up AI, teacher cannot', u(14), 'SELECT take_setup_ai_turn()', 'false');
SELECT t('Set-up AI, visitor cannot', NULL, 'SELECT take_setup_ai_turn()', 'REFUSED');
SELECT t('Platform AI count is closed', u(11), 'SELECT count(*) FROM ai_platform_usage', 'REFUSED');
SELECT t('Web name preview is ours', u(1), 'SELECT check_slug(''preview'')', 'reserved');

-- 1. SEPARATION is checked last, when every table holds real rows of B. A table without B rows would prove nothing, so that is a failure too.
INSERT INTO groups (organization_id, name) VALUES (u(200),'g');
INSERT INTO schedules (organization_id, title, day_of_week, start_time, end_time) VALUES (u(200),'s',1,'10:00','11:00');
INSERT INTO school_masters (organization_id, name) VALUES (u(200),'s');
INSERT INTO message_templates (organization_id, name, template_type, content) VALUES (u(200),'m','sms','x');
INSERT INTO communication_logs (organization_id, student_id, user_id, communication_type) VALUES (u(200),u(241),u(23),'call');
INSERT INTO inquiry_follow_ups (organization_id, inquiry_id) SELECT u(200), id FROM inquiries WHERE organization_id = u(200) LIMIT 1;
INSERT INTO site_domains (host, organization_id, kind) VALUES ('www.inst-b.in',u(200),'website');
INSERT INTO site_photos (organization_id, path) VALUES (u(200),u(200)||'/p.jpg');
INSERT INTO ai_usage (organization_id, day, calls) VALUES (u(200),CURRENT_DATE,3);
INSERT INTO receipt_counters (organization_id, fin_year, last_number) VALUES (u(200),'2020-21',1);
INSERT INTO notification_logs (organization_id, student_id, notification_type, recipient_phone, message) VALUES (u(200),u(241),'sms','9','x');
DO $$
DECLARE t TEXT; n BIGINT;
BEGIN
  FOR t IN SELECT table_name FROM information_schema.columns WHERE table_schema='public' AND column_name='organization_id' LOOP
    EXECUTE format('SELECT count(*) FROM %I WHERE organization_id = %L', t, u(200)) INTO n;
    INSERT INTO t_result (name, want, got, ok) VALUES ('B has rows to protect in '||t, '> 0', n::text, n > 0);
  END LOOP;
END $$;
DO $$
DECLARE r INT; t TEXT; tbls TEXT[];
BEGIN
  SELECT array_agg(table_name::text ORDER BY table_name) INTO tbls FROM information_schema.columns
   WHERE table_schema = 'public' AND column_name = 'organization_id';
  FOREACH r IN ARRAY ARRAY[11,12,13,14,15,16,17] LOOP
    FOREACH t IN ARRAY tbls LOOP
      INSERT INTO t_result (name, want, got, ok) SELECT format('A login %s reads B %s', r, t), '0 or REFUSED', g, g IN ('0','REFUSED')
        FROM (SELECT t_as(u(r), format('SELECT count(*) FROM %I WHERE organization_id = %L', t, u(200))) g) x;
      -- "no change" is either 0 rows or refused
      INSERT INTO t_result (name, want, got, ok) SELECT format('A login %s changes B %s', r, t), '0 or REFUSED', g, g IN ('0','REFUSED')
        FROM (SELECT t_as(u(r), format('UPDATE %I SET organization_id = organization_id WHERE organization_id = %L', t, u(200))) g) x;
      INSERT INTO t_result (name, want, got, ok) SELECT format('A login %s deletes B %s', r, t), '0 or REFUSED', g, g IN ('0','REFUSED')
        FROM (SELECT t_as(u(r), format('DELETE FROM %I WHERE organization_id = %L', t, u(200))) g) x;
    END LOOP;
    PERFORM t(format('A login %s reads institute B', r), u(r), format('SELECT count(*) FROM organizations WHERE id = %L', u(200)), '0');
  END LOOP;
  FOREACH t IN ARRAY tbls LOOP
    INSERT INTO t_result (name, want, got, ok) SELECT 'No login reads ' || t, '0 or REFUSED', g, g IN ('0','REFUSED')
      FROM (SELECT t_as(NULL, format('SELECT count(*) FROM %I', t)) g) x;
  END LOOP;
END $$;


SELECT name, want, got FROM t_result WHERE NOT ok;
SELECT count(*) AS checks, count(*) FILTER (WHERE ok) AS passed, count(*) FILTER (WHERE NOT ok) AS failed FROM t_result;
DO $$ BEGIN IF EXISTS (SELECT 1 FROM t_result WHERE NOT ok) THEN RAISE EXCEPTION 'ACCESS TEST FAILED'; END IF; END $$;
