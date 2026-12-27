-- Keep linked students when a client deletion is attempted.
-- NO ACTION also permits owner-account cascades to remove both rows in one statement.
alter table public.students
 drop constraint students_owner_id_client_id_fkey,
 add constraint students_owner_id_client_id_fkey
 foreign key (owner_id, client_id) references public.clients(owner_id, id) on delete no action;
