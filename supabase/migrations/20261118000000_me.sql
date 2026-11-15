-- Release 1, Me (docs/implementation/01-product-plan.md).
--
-- The coach service (coach_service) acts for one member at a time under row-level
-- security. Background jobs find their work through the narrow security-definer
-- functions below, which return ids only, then act for each member in turn.

-- Lessons: ten modules, in English and Hinglish -----------------------------------------

alter table core.lessons add column language core.language not null default 'en';
alter table core.lessons drop constraint lessons_position_version_key;
alter table core.lessons add constraint lessons_position_version_language_key
  unique (position, version, language);

-- DRAFT text: a practising counsellor reviews every module before launch
-- (docs/03-principles-and-curriculum.md, "Before launch"). Each body is plain text with
-- "## " section headings; the last section is the exercise the member answers.
insert into core.lessons (position, title, body, language, published) values
(1, 'Commitment is a decision', $b$Feelings rise and fall, even in good relationships. Commitment means you decide to stay and work through a bad phase, instead of leaving the moment the feeling dips.

## In everyday life
Six months into marriage, Riya and Arjun argue about everything and wonder if they rushed it. Commitment does not mean pretending all is well. It means asking "how do we get through this?" before "should we leave?".

## What it is not
Commitment never means staying where there is violence, threats or control. Your safety comes first.

## Try this
Write what would make you stay through a hard year, and what would not.$b$, 'en', true),
(2, 'Respect, never contempt', $b$Disagreeing is normal, and healthy couples disagree often. What breaks a relationship is contempt: mockery, insults, sarcasm and eye-rolling that say "you are beneath me".

## In everyday life
"You never think before you spend" attacks the person. "I got worried when I saw the bill. Can we talk about it?" names the problem and keeps the respect.

## Try this
Rewrite three contemptuous lines you have said or heard as respectful ones.$b$, 'en', true),
(3, 'Trust and acceptance', $b$Each partner lets the other lead where they are stronger, and accepts them as they are. This is the "surrender" in the name: not giving up yourself, but giving up the need to control everything.

## In everyday life
One of you is better with money, the other with people. Letting them lead there, and saying so, is trust. Correcting every decision they make is control.

## Try this
Name two areas where you would trust a partner's lead, and why.$b$, 'en', true),
(4, 'Clear, agreed roles', $b$When both people know who carries what, small things stop turning into daily fights. Roles can be traditional, equal or anything in between. What matters is that both of you chose them.

## In everyday life
Many couples fight about chores, money or in-laws because they never actually agreed who handles them. Each assumed the other knew.

## Try this
Complete your expectations profile honestly, area by area.$b$, 'en', true),
(5, 'Shared purpose', $b$A couple is building something together: a home, a family, security, a way of life. A shared picture of that future makes today's sacrifices feel worth it.

## In everyday life
If one of you dreams of a quiet life in your hometown and the other of a career abroad, it helps to say so early, while there is still room to plan.

## Try this
Describe the life you want to have built in ten years.$b$, 'en', true),
(6, 'Realistic expectations', $b$One person cannot be your everything: best friend, therapist, provider, entertainer and family all at once. Good and reliable beats perfect.

## In everyday life
Waiting for someone with no flaws means waiting forever. Ask instead which flaws you can live with, and which really matter.

## Try this
Sort your expectations of a partner into fair and unfair.$b$, 'en', true),
(7, 'Repair after conflict', $b$Fights happen in every relationship. What matters is how quickly and how well you make up afterwards.

## In everyday life
A repair can be small: "I was harsh just now, I'm sorry. Can we start again?" Said early, it stops one argument from becoming a week of silence.

## Try this
Practise an apology and a repair line for a recent argument.$b$, 'en', true),
(8, 'Appreciation and duty', $b$Each gives more than they keep score of, and says thank you often. Noticing what your partner does is what keeps them doing it.

## In everyday life
The tea made every morning, the bills paid on time, the call to your mother. Small things stop being seen once they become routine.

## Try this
List what you will give in a relationship, before what you want from it.$b$, 'en', true),
(9, 'Loyalty and honesty about money', $b$No secrets about people or finances. Hidden loans, hidden support to family and hidden friendships do the most damage when they are found out later.

## In everyday life
Telling a partner about a loan is hard. Being found out about it is much harder, for both of you.

## Try this
Answer the money questions for yourself: income, debt, and the support you give or expect to give your family.$b$, 'en', true),
(10, 'Family and community', $b$A serious relationship in India involves two families. Belonging matters, and so do boundaries. Both partners need to know what role each family will play.

## In everyday life
Will you live with parents? Who decides about festivals, money help or grandchildren? Couples who agree on this early fight about it far less later.

## Try this
Describe the role you expect each family to play in your life together.$b$, 'en', true),
(1, 'Commitment ek decision hai', $b$Feelings upar-neeche hoti rehti hain, achhe rishton mein bhi. Commitment ka matlab hai ki bura phase aane par aap chhod kar nahi jaate, balki usse saath mein paar karne ka decision lete ho.

## Roz ki zindagi mein
Shaadi ke chhe mahine baad Riya aur Arjun har baat par behas karte hain aur sochte hain ki kahin jaldi toh nahi kar di. Commitment ka matlab sab theek hone ka natak nahi hai. Matlab hai "chhodein kya?" se pehle "isse kaise paar karein?" poochhna.

## Yeh kya nahi hai
Commitment ka matlab kabhi bhi violence, dhamki ya control wale rishte mein rukna nahi hai. Aapki safety sabse pehle hai.

## Yeh try karo
Likho ki kya cheez aapko ek mushkil saal mein bhi saath rakhegi, aur kya nahi.$b$, 'hi', true),
(2, 'Respect, kabhi contempt nahi', $b$Asehmati normal hai, aur healthy couples aksar asehmat hote hain. Rishta todta hai contempt: mazaak udana, insult, taane aur aankhein ghumana, jo kehte hain "tum mujhse neeche ho".

## Roz ki zindagi mein
"Tum kabhi soch kar kharcha nahi karte" insaan par hamla hai. "Bill dekh kar mujhe tension hui. Kya hum baat kar sakte hain?" problem batata hai aur respect bachata hai.

## Yeh try karo
Teen aisi contempt wali lines ko respectful tarike se dobara likho jo aapne kahi ya suni hain.$b$, 'hi', true),
(3, 'Bharosa aur acceptance', $b$Har partner doosre ko woh kaam lead karne deta hai jismein woh zyada strong hai, aur unhe jaise hain waise accept karta hai. Yahi naam ka "surrender" hai: khud ko chhodna nahi, balki sab kuch control karne ki zaroorat ko chhodna.

## Roz ki zindagi mein
Ek paise mein achha hai, doosra logon mein. Wahan unhe lead karne dena, aur yeh kehna, bharosa hai. Unke har decision ko sudhaarna control hai.

## Yeh try karo
Do aise areas batao jahan aap partner ki lead par bharosa karoge, aur kyun.$b$, 'hi', true),
(4, 'Saaf, tay kiye hue roles', $b$Jab dono jaante hain kaun kya sambhalega, toh chhoti baatein roz ke jhagde nahi banti. Roles traditional ho sakte hain, barabar ho sakte hain, ya beech mein kuch bhi. Zaroori yeh hai ki dono ne unhe chuna ho.

## Roz ki zindagi mein
Bahut couples ghar ke kaam, paise ya in-laws par isliye ladte hain kyunki unhone kabhi tay hi nahi kiya ki kaun kya karega. Dono ne maan liya ki doosra jaanta hai.

## Yeh try karo
Apna expectations profile imaandari se, har area mein, poora karo.$b$, 'hi', true),
(5, 'Saanjha maksad', $b$Ek couple saath mein kuch bana raha hota hai: ghar, parivaar, security, jeene ka ek tarika. Future ki ek saanjhi tasveer aaj ki kurbaniyon ko worth it banati hai.

## Roz ki zindagi mein
Agar ek apne shehar mein shaant zindagi chahta hai aur doosra videsh mein career, toh yeh jaldi kehna achha hai, jab plan karne ki jagah abhi baaki hai.

## Yeh try karo
Batao ki das saal mein aap kaisi zindagi bana chuke hona chahte ho.$b$, 'hi', true),
(6, 'Realistic expectations', $b$Ek insaan aapka sab kuch nahi ho sakta: best friend, therapist, kamaane wala, entertainer aur parivaar, sab ek saath. Achha aur bharosemand, perfect se behtar hai.

## Roz ki zindagi mein
Bina kisi kami wale insaan ka intezaar hamesha ka intezaar hai. Iske bajaye poocho ki kaun si kamiyon ke saath aap jee sakte ho, aur kaun si sach mein matter karti hain.

## Yeh try karo
Partner se apni expectations ko fair aur unfair mein baanto.$b$, 'hi', true),
(7, 'Jhagde ke baad repair', $b$Har rishte mein jhagde hote hain. Matter yeh karta hai ki uske baad aap kitni jaldi aur kitne achhe se manaate ho.

## Roz ki zindagi mein
Repair chhota ho sakta hai: "Maine abhi sakhti se baat ki, sorry. Kya hum phir se shuru karein?" Jaldi kaha jaaye, toh yeh ek behas ko ek hafte ki chuppi banne se rokta hai.

## Yeh try karo
Haal ki ek behas ke liye ek sorry aur ek repair line practise karo.$b$, 'hi', true),
(8, 'Kadar aur farz', $b$Har koi jitna hisaab rakhta hai usse zyada deta hai, aur aksar shukriya kehta hai. Partner ke kaam ko notice karna hi unhe karte rehne deta hai.

## Roz ki zindagi mein
Har subah ki chai, time par bhare gaye bills, aapki maa ko kiya gaya phone. Routine ban jaane par chhoti cheezein dikhna band ho jaati hain.

## Yeh try karo
Pehle likho ki aap rishte mein kya doge, phir ki aap kya chahte ho.$b$, 'hi', true),
(9, 'Wafadari aur paise mein imaandari', $b$Logon ya paison ke baare mein koi raaz nahi. Chhupe hue loan, parivaar ko chhupi madad aur chhupi dostiyan sabse zyada nuksaan tab karti hain jab baad mein pata chalti hain.

## Roz ki zindagi mein
Partner ko loan ke baare mein batana mushkil hai. Baad mein pakde jaana dono ke liye kahin zyada mushkil hai.

## Yeh try karo
Apne liye paise ke sawaalon ke jawab do: income, karz, aur parivaar ko di jaane wali ya ummeed ki jaane wali madad.$b$, 'hi', true),
(10, 'Parivaar aur samaaj', $b$India mein ek serious rishta do parivaaron ko jodta hai. Apnapan bhi zaroori hai aur boundaries bhi. Dono partners ko pata hona chahiye ki har parivaar kya role nibhayega.

## Roz ki zindagi mein
Kya aap parents ke saath rahoge? Tyohaar, paison ki madad ya pote-potiyon ke baare mein kaun decide karega? Jo couples yeh jaldi tay kar lete hain, woh baad mein iss par bahut kam ladte hain.

## Yeh try karo
Batao ki aapki saath ki zindagi mein aap har parivaar se kya role expect karte ho.$b$, 'hi', true);

-- Coach safety: a member who seems under 18 is restricted pending review -----------------

create or replace function core.flag_under_review(member uuid)
returns void language sql security definer set search_path = '' as $$
  update core.profiles set under_review = true where id = member;
$$;
revoke all on function core.flag_under_review(uuid) from public, anon, authenticated;
grant execute on function core.flag_under_review(uuid) to coach_service;

-- The memory job may move a member to a new stage when a conversation clearly shows it.
create or replace function core.set_stage(member uuid, new_stage core.member_stage)
returns void language sql security definer set search_path = '' as $$
  update core.profiles set stage = new_stage where id = member;
$$;
revoke all on function core.set_stage(uuid, core.member_stage) from public, anon, authenticated;
grant execute on function core.set_stage(uuid, core.member_stage) to coach_service;

-- Messages older than the recent window are folded into coach_threads.summary up to here.
alter table private.coach_threads add column summarised_through timestamptz;

-- Background job work lists -------------------------------------------------------------
-- Each returns ids only. The job then acts for one member at a time, so row-level
-- security applies to every row it reads or writes.

-- Coach threads quiet for at least `quiet` with messages the memory job has not read.
create or replace function private.threads_due_for_memory(quiet interval)
returns table (thread_id uuid, member_id uuid)
language sql stable security definer set search_path = '' as $$
  select t.id, t.member_id from private.coach_threads t
   where t.last_message_at < now() - quiet
     and t.last_message_at > coalesce(t.memory_processed_at, '-infinity'::timestamptz)
   order by t.last_message_at
   limit 200;
$$;

-- Members whose reminder time, in their own time zone, passed in the `window_minutes`
-- before `at`, who have not checked in today, with their device tokens.
create or replace function core.due_checkin_reminders(at timestamptz, window_minutes integer)
returns table (member_id uuid, language core.language, token text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.language, t.token
    from core.profiles p
    join core.push_tokens t on t.member_id = p.id
   where p.reminder_time is not null
     and not p.under_review
     -- The reminder time passed within the last window (wrapping at midnight), so a job
     -- that runs a few seconds late still catches it, and the next run does not repeat it.
     and mod(extract(epoch from ((at at time zone p.timezone)::time - p.reminder_time))::integer + 86400, 86400)
         < window_minutes * 60
     and not exists (
       select 1 from private.checkins c
        where c.member_id = p.id and c.day = (at at time zone p.timezone)::date
     );
$$;

-- Members who checked in during the month starting `period` and have no reflection for it.
create or replace function private.members_due_reflection(period date)
returns table (member_id uuid)
language sql stable security definer set search_path = '' as $$
  select distinct c.member_id from private.checkins c
   where c.day >= period and c.day < (period + interval '1 month')::date
     and not exists (select 1 from private.reflections r where r.member_id = c.member_id and r.period = period);
$$;

revoke all on function private.threads_due_for_memory(interval), core.due_checkin_reminders(timestamptz, integer),
  private.members_due_reflection(date) from public, anon, authenticated;
grant execute on function private.threads_due_for_memory(interval), core.due_checkin_reminders(timestamptz, integer),
  private.members_due_reflection(date) to coach_service;

-- Job state, such as the id of a pending batch. Holds ids and timestamps, never content.
create table ops.job_state (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table ops.job_state enable row level security;

create or replace function ops.get_job_state(job_key text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select value from ops.job_state where key = job_key;
$$;
create or replace function ops.set_job_state(job_key text, job_value jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into ops.job_state (key, value) values (job_key, job_value)
  on conflict (key) do update set value = excluded.value, updated_at = now();
$$;
revoke all on function ops.get_job_state(text), ops.set_job_state(text, jsonb) from public, anon, authenticated;
grant execute on function ops.get_job_state(text), ops.set_job_state(text, jsonb) to coach_service;

-- Account deletion ----------------------------------------------------------------------
-- A space outlives the member who created it, so the partner keeps a read-only copy of
-- the agreements they accepted (03-data-model.md, "Deleting and leaving").
alter table shared.spaces alter column created_by drop not null;
alter table shared.spaces drop constraint spaces_created_by_fkey;
alter table shared.spaces add constraint spaces_created_by_fkey
  foreign key (created_by) references core.profiles (id) on delete set null;
alter table shared.topics alter column opened_by drop not null;
alter table shared.topics drop constraint topics_opened_by_fkey;
alter table shared.topics add constraint topics_opened_by_fkey
  foreign key (opened_by) references core.profiles (id) on delete set null;

-- Deletes everything a member owns in one step: closes their shared space as if they
-- left it, then deletes the profile, which removes every private row with it. The login
-- itself is removed afterwards through the Auth admin interface. Called only by the
-- account function with the service role, after it verified a fresh login.
create or replace function core.delete_member(member uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare s uuid;
begin
  for s in select m.space_id from shared.space_members m join shared.spaces sp on sp.id = m.space_id
            where m.member_id = member and sp.status = 'active'
  loop
    update shared.spaces set status = 'closed', closed_at = now() where id = s;
    delete from shared.topic_messages where space_id = s;
    update shared.topics set status = 'closed' where space_id = s;
    update shared.agreements set status = 'ended' where space_id = s and status <> 'ended';
  end loop;
  delete from core.profiles where id = member;
  insert into ops.audit_log (actor, action, target) values ('member', 'account_deleted', member::text);
end;
$$;
revoke all on function core.delete_member(uuid) from public, anon, authenticated, coach_service, mediator_service;
grant execute on function core.delete_member(uuid) to service_role;
