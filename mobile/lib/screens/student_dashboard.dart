import 'campus_assistant.dart';
import 'dart:convert';
import 'messages_screen.dart';
import 'dart:io';
import 'package:open_filex/open_filex.dart';
import 'package:path_provider/path_provider.dart';
import '../services/event_calendar.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:material_ui/material_ui.dart';

import '../models/campus_models.dart';
import '../services/campus_api.dart';
import '../services/live_diagnostics.dart';
import '../services/dashboard_feeds.dart';
import 'timetable_panel.dart';
import 'assignment_tracker.dart';
import 'planner_backup_screen.dart';
import 'study_planner.dart';
import 'campus_calendar.dart';
import '../services/study_plan.dart';
import '../services/assignments.dart';
import 'academic_resources_panel.dart';
import 'my_complaints_screen.dart';
import 'my_fees_screen.dart';
import 'marketplace_screen.dart';
import 'lost_found_screen.dart';
import 'societies_screen.dart';
import 'notifications_screen.dart';

const _navy = Color(0xFF142A3F);
const _teal = Color(0xFF10AC99);
const _muted = Color(0xFF73889B);
const _line = Color(0xFFE1EAEE);

String _date(DateTime? date) {
  if (date == null) return 'Date to be announced';
  String two(int value) => value.toString().padLeft(2, '0');
  final hours = date.hour % 12 == 0 ? 12 : date.hour % 12;
  final period = date.hour >= 12 ? 'PM' : 'AM';
  return '${two(date.day)}/${two(date.month)}/${date.year} · '
      '${two(hours)}:${two(date.minute)} $period';
}

class StudentDashboard extends StatefulWidget {
  final CampusApi api;
  final CampusProfile profile;
  final ValueChanged<CampusProfile>? onProfileChanged;
  /// When true, the UI uses in-memory fictional records only.
  final bool previewMode;
  const StudentDashboard({
    super.key,
    required this.api,
    required this.profile,
    this.onProfileChanged,
    this.previewMode = false,
  });

  @override
  State<StudentDashboard> createState() => _StudentDashboardState();
}

class _StudentDashboardState extends State<StudentDashboard> {
  int _tab = 0;
  String _receiptQuery='';
  bool _loading = true;
  String? _error;
  String? _busyEvent;
  bool _checkingDiagnostics = false;
  List<CampusDiagnosticCheck>? _diagnostics;
  List<CampusEvent> _events = const [];
  List<CampusRegistration> _registrations = const [];
  List<CampusAnnouncement> _announcements = const [];

  @override
  void initState() {
    super.initState();
    _reload();
  }

  Future<void> _reload() async {
    setState(() { _loading = true; _error = null; _studySummary=null; });
    try {
      final data = await loadDashboardFeeds(
        widget.api,
        canRegister: widget.profile.canRegister,
      );
      if (!mounted) return;
      setState(() {
        _events = data.events;
        _registrations = data.registrations;
        _announcements = data.announcements;
        _error = data.failures.isEmpty ? null : data.failures.join(' · ');
      });
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Unable to refresh campus content.');
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _register(CampusEvent event) async {
    if (_busyEvent != null) return;
    setState(() => _busyEvent = event.id);
    try {
      await widget.api.registerForEvent(event, widget.profile);
      if (!mounted) return;
      _snack(widget.previewMode
          ? 'Demo registration saved locally. No real reservation was made.'
          : 'Registration confirmed. Your identity remains private.');
      await _reload();
    } catch (error) {
      if (!mounted) return;
      final message = error.toString();
      if (error is CampusApiException && error.statusCode == 409) {
        // May have succeeded in another request/device: re-read ONLY this
        // student's own registrations before telling them the outcome.
        await _reload();
      }
      if (mounted) _snack(message, error: true);
    } finally {
      if (mounted) setState(() => _busyEvent = null);
    }
  }

  Future<void> _checkLiveConnection() async {
    if (_checkingDiagnostics || widget.previewMode) return;
    setState(() {
      _checkingDiagnostics = true;
      _diagnostics = null;
    });
    try {
      final results = await runCampusDiagnostics(widget.api, widget.profile);
      if (mounted) setState(() => _diagnostics = results);
    } finally {
      if (mounted) setState(() => _checkingDiagnostics = false);
    }
  }

  void _snack(String message, {bool error = false}) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(
        content: Text(message),
        backgroundColor: error ? const Color(0xFF9C394B) : _navy,
      ));
  }

  void _selectTab(int value) => setState(() { _tab=value; _receiptQuery=''; });

  void _openMarketplace() {
    Navigator.of(context).push(MaterialPageRoute<void>(
      builder: (_) => MarketplaceScreen(
        api: widget.api,profile: widget.profile,previewMode: widget.previewMode,
      ),
    ));
  }

  void _openNotifications() {
    Navigator.of(context).push(MaterialPageRoute<void>(
      builder: (_) => NotificationsScreen(
        api: widget.api,previewMode: widget.previewMode,
      ),
    ));
  }

  void _openSocieties() {
    Navigator.of(context).push(MaterialPageRoute<void>(
      builder: (_) => SocietiesScreen(
        api: widget.api,previewMode: widget.previewMode,
      ),
    ));
  }

  void _openLostFound() {
    Navigator.of(context).push(MaterialPageRoute<void>(
      builder: (_) => LostFoundScreen(
        api: widget.api,profile: widget.profile,previewMode: widget.previewMode,
      ),
    ));
  }

  @override
  Widget build(BuildContext context) {
    final accountKey = _accountKey;
    const pages = ['Overview', 'Campus events', 'My registrations', 'Announcements', 'My profile', 'Timetable', 'Academic resources'];
    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            Container(
              width: 37,
              height: 37,
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(11),
                color: _teal,
              ),
              child: const Center(
                child: Text('C·', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w900)),
              ),
            ),
            const SizedBox(width: 10),
            Text(widget.previewMode ? 'CampusConnect · DEMO' : 'CampusConnect',
                style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 19)),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Refresh campus data',
            onPressed: _loading ? null : _reload,
            icon: const Icon(Icons.refresh_rounded),
          ),
          const SizedBox(width: 7),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? _Failure(message: _error!, retry: _reload)
              : RefreshIndicator(
                  onRefresh: _reload,
                  child: SafeArea(
                    child: Center(
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 750),
                        child: ListView(
                          physics: const AlwaysScrollableScrollPhysics(),
                          padding: const EdgeInsets.fromLTRB(20, 14, 20, 28),
                          children: [
                            _topBlock(pages[_tab]),
                            const SizedBox(height: 22),
                            switch (_tab) {
                              0 => _overview(),
                              1 => _eventList(),
                              2 => _myRegistrations(),
                              3 => _CampusSearch<CampusAnnouncement>(
                                heading:'Official campus updates', label:'Search notices', hint:'Title or message',
                                filterLabel:'Audience', options:const {'all':'All audiences','university':'University',
                                  'department':'Department','society':'Society'},
                                initial:_announcements, card:_announcementCard, noun:'notices',
                                search:(q, scope)=>widget.api.searchAnnouncements(q, scope:scope),
                              ),
                              4 => _profilePage(),
                              5 => TimetablePanel(key:ValueKey(accountKey),accountKey:accountKey,
                                api: widget.api,
                                previewMode: widget.previewMode,
                              ),
                              _ => AcademicResourcesPanel(key:ValueKey(accountKey),accountKey:accountKey,
                                api: widget.api,
                                previewMode: widget.previewMode,
                              ),
                            },
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _tab,
        labelBehavior: NavigationDestinationLabelBehavior.onlyShowSelected,
        onDestinationSelected: _selectTab,
        destinations: const [
          NavigationDestination(icon: Icon(Icons.dashboard_outlined), selectedIcon: Icon(Icons.dashboard), label: 'Home'),
          NavigationDestination(icon: Icon(Icons.event_outlined), selectedIcon: Icon(Icons.event), label: 'Events'),
          NavigationDestination(icon: Icon(Icons.verified_outlined), selectedIcon: Icon(Icons.verified), label: 'Mine'),
          NavigationDestination(icon: Icon(Icons.campaign_outlined), selectedIcon: Icon(Icons.campaign), label: 'Notices'),
          NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person), label: 'Profile'),
          NavigationDestination(icon: Icon(Icons.calendar_month_outlined),
            selectedIcon: Icon(Icons.calendar_month), label: 'Classes'),
          NavigationDestination(icon: Icon(Icons.menu_book_outlined),
            selectedIcon: Icon(Icons.menu_book), label: 'Notes'),
        ],
      ),
    );
  }

  Widget _topBlock(String title) => Container(
        padding: const EdgeInsets.all(23),
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            colors: [Color(0xFF18384D), Color(0xFF0A7780)],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
          borderRadius: BorderRadius.circular(22),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(widget.previewMode ? 'OFFLINE DEMO / FICTIONAL DATA' : 'COMSATS ABBOTTABAD / STUDENT',
                style: TextStyle(color: Colors.teal.shade50, fontSize: 10, letterSpacing: 1.7, fontWeight: FontWeight.w800)),
            const SizedBox(height: 13),
            Text(title,
                style: const TextStyle(color: Colors.white, fontSize: 27, fontWeight: FontWeight.w900)),
            const SizedBox(height: 8),
            Text(widget.previewMode
                ? 'This preview does not connect to Firebase, Express, or MongoDB.'
                : 'Campus information, with student privacy built in.',
                style: TextStyle(color: Color(0xFFCCEDE8), fontSize: 12)),
          ],
        ),
      );

  String get _accountKey => widget.previewMode ? 'preview' : 'live:${widget.api.baseUri}:${widget.profile.id}';

  Future<StudyPlan>? _studySummary;
  String? _summaryAccount;

  Future<void> _openStudyPage(Widget page) async {
    await Navigator.of(context).push(MaterialPageRoute<void>(builder:(_)=>page));
    if(mounted)setState(()=>_studySummary=null);
  }

  Widget _overview() {
    if(widget.profile.canRegister && (_studySummary==null || _summaryAccount!=_accountKey)){
      _summaryAccount=_accountKey;
      _studySummary=StudyPlan.read(_accountKey);
    }
    final upcoming = _events.where((e) =>
      e.startsAt == null || e.startsAt!.isAfter(DateTime.now())).toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Hello, ${widget.profile.name.split(' ').first} 👋',
            style: const TextStyle(fontSize: 23, fontWeight: FontWeight.w800, color: _navy)),
        const SizedBox(height: 4),
        const Text('Your campus at a glance', style: TextStyle(color: _muted)),
        const SizedBox(height: 12),
        if(widget.profile.canRegister)...[
          FutureBuilder<StudyPlan>(future:_studySummary,builder:(context,snapshot){
            if(snapshot.connectionState!=ConnectionState.done)return const SizedBox.shrink();
            if(snapshot.hasError)return TextButton(onPressed:()=>setState(()=>_studySummary=null),child:const Text('Retry study overview'));
            final plan=snapshot.requireData;
            final week=studyWeek(DateTime.now());
            final goals=plan.goals.where((g)=>g.week==week);
            final complete=goals.where((g)=>g.complete(plan.assignments)).length;
            final deadlines=sortedAssignments(plan.assignments).where((a)=>!a.done).take(3);
            return Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
              Text('This week: $complete of ${goals.length} study goals complete'),
              for(final item in deadlines)Text('${item.due.toIso8601String().substring(0,10)} · ${item.title}'),
            ]);
          }),
          Wrap(spacing:8,children:[
            OutlinedButton(onPressed:()=>_openStudyPage(CampusCalendar(api:widget.api,accountKey:_accountKey)),child:const Text('Campus calendar')),
            OutlinedButton(onPressed:()=>_openStudyPage(StudyPlanner(accountKey:_accountKey)),child:const Text('Weekly study planner')),
            OutlinedButton(onPressed:()=>_openStudyPage(AssignmentTracker(accountKey:_accountKey)),child:const Text('My assignments')),
            if(!widget.previewMode)OutlinedButton(onPressed:()=>_openStudyPage(PlannerBackupScreen(api:widget.api,accountKey:_accountKey)),child:const Text('Planner backup')),
          ]),
        ],
        SizedBox(width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: _openMarketplace,
            icon: const Icon(Icons.storefront_outlined),
            label: const Text('Browse student Marketplace'),
          ),
        ),
        const SizedBox(height: 8),
        SizedBox(width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: _openLostFound,
            icon: const Icon(Icons.search_outlined),
            label: const Text('Campus Lost & Found'),
          ),
        ),
        const SizedBox(height: 8),
        SizedBox(width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: _openSocieties,
            icon: const Icon(Icons.groups_outlined),
            label: const Text('Browse campus societies'),
          ),
        ),
        const SizedBox(height: 8),
        SizedBox(width: double.infinity,
          child: OutlinedButton.icon(
            onPressed: _openNotifications,
            icon: const Icon(Icons.notifications_outlined),
            label: const Text('My campus notifications'),
          ),
        ),
        const SizedBox(height: 20),
        Row(
          children: [
            Expanded(child: _Metric(label: 'Upcoming events', value: upcoming.length.toString(), icon: Icons.event_note)),
            const SizedBox(width: 12),
            Expanded(child: _Metric(label: 'My registrations', value: _registrations.length.toString(), icon: Icons.verified_user_outlined)),
          ],
        ),
        const SizedBox(height: 22),
        _SectionHeader(
          title: 'Upcoming events',
          trailing: TextButton(onPressed: () => _selectTab(1), child: const Text('View all →')),
        ),
        const SizedBox(height: 10),
        if (upcoming.isEmpty)
          const _EmptyView(title: 'No events published yet', detail: 'Verified Faculty and Society Managers will publish campus events here.')
        else
          ...upcoming.take(3).map(_eventCard),
        const SizedBox(height: 19),
        _SectionHeader(
          title: 'Latest announcements',
          trailing: TextButton(onPressed: () => _selectTab(3), child: const Text('View all →')),
        ),
        const SizedBox(height: 10),
        if (_announcements.isEmpty)
          const _EmptyView(title: 'No announcements yet', detail: 'Official campus updates will appear here.')
        else
          ..._announcements.take(2).map(_announcementCard),
      ],
    );
  }

  Widget _eventList() => _CampusSearch<CampusEvent>(
    heading:'Published events', label:'Search events', hint:'Title or venue',
    filterLabel:'Event dates', options:const {'all':'All dates','upcoming':'Upcoming','past':'Past'},
    initial:_events, search:widget.api.searchEvents, card:_eventCard, noun:'events',
  );

  Future<void> _openCalendar(CampusEvent event) async {
    final contents = eventCalendar(event, DateTime.now());
    if (contents == null) {
      _snack('Only upcoming events with valid dates can be exported.');
      return;
    }
    try {
      final directory = await getTemporaryDirectory();
      final file = File('${directory.path}/campus-event-${event.id}.ics');
      await file.writeAsString(contents, flush: true);
      final result = await OpenFilex.open(file.path, type: 'text/calendar', uti: 'com.apple.ical.ics');
      if (mounted && result.type != ResultType.done) {
        _snack('Install a calendar app that can open .ics files.', error: true);
      }
    } catch (_) {
      if (mounted) _snack('Could not open the calendar file.', error: true);
    }
  }

  Widget _eventCard(CampusEvent event) {
    final registered = studentIsRegistered(event.id, _registrations);
    final canRegister = widget.profile.canRegister &&
        !registered && event.registrationOpen && !event.isFull;
    final progress = event.capacity <= 0
        ? 0.0
        : (event.confirmedCount / event.capacity).clamp(0.0, 1.0);
    return Padding(
      padding: const EdgeInsets.only(bottom: 13),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(19),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(child: Text(_date(event.startsAt),
                      style: const TextStyle(color: _teal, fontSize: 11, fontWeight: FontWeight.w800))),
                  _StatusTag(
                    title: registered ? 'Confirmed' : event.isFull ? 'Full' : event.registrationOpen ? 'Open' : 'Closed',
                    positive: registered || (!event.isFull && event.registrationOpen),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Text(event.title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: _navy)),
              const SizedBox(height: 7),
              Text(event.description,
                  style: const TextStyle(color: _muted, fontSize: 12, height: 1.5)),
              const SizedBox(height: 13),
              Text('📍 ${event.venue}', style: const TextStyle(color: _muted, fontSize: 12)),
              const SizedBox(height: 17),
              Row(
                children: [
                  Expanded(child: Text('${event.confirmedCount} / ${event.capacity} confirmed',
                      style: const TextStyle(color: _muted, fontSize: 11))),
                  Text('${event.seatsRemaining} seats available',
                      style: const TextStyle(color: _muted, fontSize: 11)),
                ],
              ),
              const SizedBox(height: 7),
              LinearProgressIndicator(
                value: progress,
                minHeight: 6,
                backgroundColor: const Color(0xFFE6EEF0),
                borderRadius: BorderRadius.circular(8),
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: canRegister && _busyEvent == null
                      ? () => _register(event)
                      : null,
                  child: Text(
                    _busyEvent == event.id
                        ? 'Registering...'
                        : registered ? '✓ You are registered'
                        : event.isFull ? 'Event full'
                        : event.registrationOpen ? 'Register for event' : 'Registration unavailable',
                  ),
                ),
              ),
              if (event.startsAt?.isAfter(DateTime.now()) == true && event.endsAt?.isAfter(event.startsAt!) == true)
                OutlinedButton.icon(onPressed: () => _openCalendar(event), icon: const Icon(Icons.event),
                  label: const Text('Add to phone calendar')),
              if (registered)
                const Padding(
                  padding: EdgeInsets.only(top: 9),
                  child: Text(
                    'Your personal registration is private to you and authorized organizers.',
                    style: TextStyle(fontSize: 10, color: Color(0xFF398477)),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _myRegistrations() {
    final byId={for(final event in _events)event.id:event};
    final rows=_registrations.where((r){
      final event=byId[r.eventId];
      final title=r.event?.title??event?.title??'';
      final venue=r.event?.venue??event?.venue??'';
      return title.toLowerCase().contains(_receiptQuery) || venue.toLowerCase().contains(_receiptQuery);
    }).toList();
    return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const _SectionHeader(title: 'My confirmed registrations'),
          const Padding(
            padding: EdgeInsets.only(top: 5, bottom: 17),
            child: Text(
              'Only your authenticated student account can retrieve this list.',
              style: TextStyle(color: _muted, fontSize: 12),
            ),
          ),
          if(_registrations.isNotEmpty) TextFormField(
            initialValue:_receiptQuery,maxLength:80,
            decoration:const InputDecoration(labelText:'Search my registrations',hintText:'Event title or venue'),
            onChanged:(value)=>setState(()=>_receiptQuery=value.trim().toLowerCase())),
          if(_registrations.length==100) const Text('Searching your 100 most recent registrations.'),
          if (_registrations.isEmpty)
            const _EmptyView(
              title: 'No registrations yet',
              detail: 'Browse events and register during an open registration window.',
            )
          else if(rows.isEmpty) const Text('No matching registrations.')
          else
            ...rows.map((registration) {
              final event=byId[registration.eventId];
              final details = registration.event;
              final venue = details?.venue ?? event?.venue ?? '';
              final lines = [
                'Confirmed ${_date(registration.confirmedAt)}',
                if (details != null || event != null) _date(details?.startsAt ?? event?.startsAt)
                else 'Contact organizer for details',
                if (venue.isNotEmpty) venue,
                if (details?.status == 'cancelled') 'Event cancelled',
              ];
              return Padding(
                padding: const EdgeInsets.only(bottom: 11),
                child: Card(
                  child: ListTile(
                    contentPadding: const EdgeInsets.all(16),
                    leading: const CircleAvatar(
                      backgroundColor: Color(0xFFE0F8F1),
                      child: Icon(Icons.check_circle, color: Color(0xFF168F7D)),
                    ),
                    title: Text(details?.title ?? event?.title ?? 'Event unavailable or cancelled',
                        style: const TextStyle(fontWeight: FontWeight.w800)),
                    trailing:!widget.previewMode && details?.status=='published' && event?.endsAt?.isBefore(DateTime.now())!=true?IconButton(
                      tooltip:'Show QR ticket',icon:const Icon(Icons.qr_code),onPressed:()async{
                        try{
                          final ticket=await widget.api.issueEventTicket(registration.id);
                          final bytes=base64Decode((ticket['image'] as String).split(',').last);
                          if(!mounted)return;
                          await showDialog<void>(context:context,builder:(context)=>AlertDialog(
                            title:const Text('Private event ticket'),content:Column(mainAxisSize:MainAxisSize.min,children:[
                              Image.memory(bytes),Text('Expires ${_date(DateTime.parse(ticket['expiresAt'] as String))}')
                            ]),actions:[TextButton(onPressed:()=>Navigator.pop(context),child:const Text('Close'))]));
                        }catch(_){if(mounted)ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content:Text('Ticket unavailable. Refresh your registration and try again.')));}
                      }):null,
                    subtitle: Text(lines.join('\n')),
                    isThreeLine: true,
                  ),
                ),
              );
            }),
          const SizedBox(height: 14),
          OutlinedButton(
            onPressed: () => _selectTab(1),
            child: const Text('Explore campus events'),
          ),
        ],
      );

  }

  Widget _announcementCard(CampusAnnouncement announcement) => Padding(
        padding: const EdgeInsets.only(bottom: 13),
        child: Card(
          child: Padding(
            padding: const EdgeInsets.all(19),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(children: [
                  _StatusTag(title: announcement.scope.toUpperCase(), positive: true),
                  const Spacer(),
                  Text(_date(announcement.publishedAt),
                      style: const TextStyle(fontSize: 10, color: _muted)),
                ]),
                const SizedBox(height: 12),
                Text(announcement.title, style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 16)),
                const SizedBox(height: 10),
                Text(announcement.body, style: const TextStyle(color: _muted, height: 1.65)),
              ],
            ),
          ),
        ),
      );

  Future<void> _editProfile() async {
    var name = widget.profile.name;
    var registration = widget.profile.registrationNo ?? '';
    final form = GlobalKey<FormState>();
    final save = await showDialog<bool>(context: context, builder: (dialogContext) =>
      AlertDialog(title: const Text('Edit profile'), content: SingleChildScrollView(
        child: Form(key: form, child: Column(mainAxisSize: MainAxisSize.min, children: [
          TextFormField(initialValue: name, maxLength: 120,
            decoration: const InputDecoration(labelText: 'Full name'),
            validator: (value) => (value ?? '').trim().length < 2 ? 'Enter at least two characters' : null,
            onChanged: (value) => name = value),
          TextFormField(initialValue: registration, maxLength: 40,
            decoration: const InputDecoration(labelText: 'Registration number (optional)'),
            validator: (value) {
              final length = (value ?? '').trim().length;
              return length > 0 && length < 3 ? 'Enter at least three characters' : null;
            }, onChanged: (value) => registration = value),
        ]))),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialogContext, false), child: const Text('Cancel')),
          FilledButton(onPressed: () {
            if (form.currentState!.validate()) Navigator.pop(dialogContext, true);
          }, child: const Text('Save')),
        ]));
    if (save != true || !mounted) return;
    setState(() => _savingProfile = true);
    try {
      final profile = await widget.api.updateProfile(name, registration);
      if (mounted) {
        widget.onProfileChanged?.call(profile);
        _snack('Profile saved.');
      }
    } catch (error) {
      if (mounted) _snack(error.toString());
    } finally {
      if (mounted) setState(() => _savingProfile = false);
    }
  }

  bool _savingProfile = false;

  Widget _profilePage() => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _SectionHeader(title: widget.previewMode
              ? 'Demo profile · not a real login'
              : 'Your verified identity'),
          const SizedBox(height: 13),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(21),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  CircleAvatar(
                    radius: 26,
                    backgroundColor: const Color(0xFFDEF7F1),
                    child: Text(widget.profile.name.isEmpty
                        ? 'S' : widget.profile.name[0].toUpperCase(),
                        style: const TextStyle(fontWeight: FontWeight.w900, color: Color(0xFF168E81))),
                  ),
                  const SizedBox(height: 14),
                  Text(widget.profile.name,
                      style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900)),
                  const SizedBox(height: 7),
                  Text(widget.profile.email, style: const TextStyle(color: _muted)),
                  const SizedBox(height: 14),
                  const Divider(color: _line),
                  if (!widget.previewMode && widget.onProfileChanged != null)
                    OutlinedButton(onPressed: _savingProfile ? null : _editProfile,
                      child: Text(_savingProfile ? 'Saving…' : 'Edit profile')),
                  if (!widget.previewMode)
                    OutlinedButton.icon(icon: const Icon(Icons.mail_outline),
                      label: const Text('Messages'), onPressed: () => Navigator.push(context,
                        MaterialPageRoute<void>(builder: (_) => MessagesScreen(api: widget.api)))),
                  if (!widget.previewMode)
                    OutlinedButton(onPressed: () => Navigator.push(context,
                      MaterialPageRoute<void>(builder: (_) => CampusAssistant(api: widget.api))),
                      child: const Text('Campus assistant')),
                  _ProfileField('Account', widget.profile.status),
                  _ProfileField('Role', widget.profile.roles.join(', ')),
                  _ProfileField('Registration no.', widget.profile.registrationNo ?? 'Not provided'),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.tonalIcon(
                      icon: const Icon(Icons.support_agent_outlined),
                      label: const Text('My complaints & tracking'),
                      onPressed: widget.profile.canRegister
                          ? () => Navigator.of(context).push(
                                MaterialPageRoute<void>(
                                  builder: (_) => MyComplaintsScreen(
                                    api: widget.api,
                                    previewMode: widget.previewMode,
                                  ),
                                ),
                              )
                          : null,
                    ),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.tonalIcon(
                      icon: const Icon(Icons.storefront_outlined),
                      label: const Text('Student Marketplace'),
                      onPressed: widget.profile.canRegister ? _openMarketplace : null,
                    ),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.tonalIcon(
                      icon: const Icon(Icons.search_outlined),
                      label: const Text('Lost & Found'),
                      onPressed: widget.profile.canRegister ? _openLostFound : null,
                    ),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.tonalIcon(
                      icon: const Icon(Icons.groups_outlined),
                      label: const Text('Society memberships'),
                      onPressed: widget.profile.canRegister ? _openSocieties : null,
                    ),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.tonalIcon(
                      icon: const Icon(Icons.notifications_outlined),
                      label: const Text('Notification inbox'),
                      onPressed: _openNotifications,
                    ),
                  ),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.tonalIcon(
                      icon: const Icon(Icons.account_balance_wallet_outlined),
                      label: const Text('My fees & dues'),
                      onPressed: widget.profile.canRegister
                          ? () => Navigator.of(context).push(
                                MaterialPageRoute<void>(
                                  builder: (_) => MyFeesScreen(
                                    api: widget.api,
                                    previewMode: widget.previewMode,
                                  ),
                                ),
                              )
                          : null,
                    ),
                  ),
                  const SizedBox(height: 15),
                  const Text(
                    'Only the university Admin can approve privileged roles. '
                    'Your event registrations are not published to other students.',
                    style: TextStyle(fontSize: 11, color: _muted, height: 1.6),
                  ),
                  const SizedBox(height: 17),
                  if (!widget.previewMode) ...[
                    const Divider(color: _line),
                    const SizedBox(height: 12),
                    const Text('Live connection diagnostics',
                        style: TextStyle(fontWeight: FontWeight.w900,
                            fontSize: 15, color: _navy)),
                    const SizedBox(height: 7),
                    const Text(
                      'Read-only checks for the backend, Firebase identity, '
                      'private registrations, events and announcements. '
                      'No tokens or other students’ details are displayed.',
                      style: TextStyle(fontSize: 11, color: _muted, height: 1.6),
                    ),
                    const SizedBox(height: 12),
                    FilledButton.tonalIcon(
                      onPressed: _checkingDiagnostics ? null : _checkLiveConnection,
                      icon: const Icon(Icons.fact_check_outlined),
                      label: Text(_checkingDiagnostics
                          ? 'Checking connection…' : 'Check live connections'),
                    ),
                    if (_checkingDiagnostics)
                      const Padding(
                        padding: EdgeInsets.symmetric(vertical: 12),
                        child: LinearProgressIndicator(),
                      ),
                    if (_diagnostics != null) ...[
                      const SizedBox(height: 9),
                      for (final check in _diagnostics!)
                        Padding(
                          padding: const EdgeInsets.only(top: 11),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Icon(check.passed
                                  ? Icons.check_circle_rounded
                                  : Icons.error_outline_rounded,
                                  color: check.passed
                                      ? const Color(0xFF169A78)
                                      : const Color(0xFFBB5261),
                                  size: 20),
                              const SizedBox(width: 10),
                              Expanded(child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(check.label, style: const TextStyle(
                                      fontWeight: FontWeight.w800, fontSize: 12)),
                                  const SizedBox(height: 3),
                                  Text(check.detail, style: const TextStyle(
                                      fontSize: 11, color: _muted, height: 1.5)),
                                ],
                              )),
                            ],
                          ),
                        ),
                    ],
                    const SizedBox(height: 14),
                  ],
                  if (widget.previewMode)
                    const Text('OFFLINE PREVIEW — No real account is signed in.',
                      style: TextStyle(color: Color(0xFF98561B),
                        fontWeight: FontWeight.w800, fontSize: 11))
                  else
                    OutlinedButton.icon(
                      onPressed: () => FirebaseAuth.instance.signOut(),
                      icon: const Icon(Icons.logout),
                      label: const Text('Sign out'),
                    ),
                ],
              ),
            ),
          ),
        ],
      );
}

class _Metric extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  const _Metric({required this.label, required this.value, required this.icon});

  @override
  Widget build(BuildContext context) => Card(
        child: Padding(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(icon, color: _teal, size: 23),
              const SizedBox(height: 16),
              Text(label, style: const TextStyle(color: _muted, fontSize: 11)),
              const SizedBox(height: 7),
              Text(value, style: const TextStyle(fontSize: 27, fontWeight: FontWeight.w900)),
            ],
          ),
        ),
      );
}

class _SectionHeader extends StatelessWidget {
  final String title;
  final Widget? trailing;
  const _SectionHeader({required this.title, this.trailing});

  @override
  Widget build(BuildContext context) => Row(
        children: [
          Expanded(child: Text(title,
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: _navy))),
          ?trailing,
        ],
      );
}

class _StatusTag extends StatelessWidget {
  final String title;
  final bool positive;
  const _StatusTag({required this.title, required this.positive});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 6),
        decoration: BoxDecoration(
          color: positive ? const Color(0xFFE6F8F1) : const Color(0xFFFFF0DA),
          borderRadius: BorderRadius.circular(18),
        ),
        child: Text(title,
            style: TextStyle(
              fontSize: 10,
              color: positive ? const Color(0xFF16846C) : const Color(0xFF916C22),
              fontWeight: FontWeight.w800,
            )),
      );
}

class _EmptyView extends StatelessWidget {
  final String title;
  final String detail;
  const _EmptyView({required this.title, required this.detail});

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 34),
        width: double.infinity,
        decoration: BoxDecoration(
          color: Colors.white,
          border: Border.all(color: _line),
          borderRadius: BorderRadius.circular(18),
        ),
        child: Column(children: [
          const Icon(Icons.layers_clear_outlined, size: 39, color: _teal),
          const SizedBox(height: 12),
          Text(title, textAlign: TextAlign.center,
              style: const TextStyle(fontWeight: FontWeight.w900)),
          const SizedBox(height: 8),
          Text(detail, textAlign: TextAlign.center,
              style: const TextStyle(color: _muted, fontSize: 12, height: 1.6)),
        ]),
      );
}

class _ProfileField extends StatelessWidget {
  final String label;
  final String value;
  const _ProfileField(this.label, this.value);

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 9),
        child: Row(
          children: [
            SizedBox(width: 113, child: Text(label, style: const TextStyle(color: _muted))),
            Expanded(child: Text(value, style: const TextStyle(fontWeight: FontWeight.w700))),
          ],
        ),
      );
}

class _Failure extends StatelessWidget {
  final String message;
  final VoidCallback retry;
  const _Failure({required this.message, required this.retry});

  @override
  Widget build(BuildContext context) => Center(
        child: Padding(
          padding: const EdgeInsets.all(26),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.wifi_off_rounded, color: Color(0xFFBF5362), size: 41),
              const SizedBox(height: 17),
              const Text('Cannot load campus content',
                  style: TextStyle(fontWeight: FontWeight.w900, fontSize: 18)),
              const SizedBox(height: 9),
              Text(message, textAlign: TextAlign.center),
              const SizedBox(height: 17),
              FilledButton(onPressed: retry, child: const Text('Try again')),
            ],
          ),
        ),
      );
}

class _CampusSearch<T> extends StatefulWidget {
  final String heading, label, hint, filterLabel, noun;
  final Map<String,String> options;
  final List<T> initial;
  final Future<List<T>> Function(String, String) search;
  final Widget Function(T) card;
  const _CampusSearch({required this.heading, required this.label, required this.hint,
    required this.filterLabel, required this.noun, required this.options,
    required this.initial, required this.search, required this.card});

  @override
  State<_CampusSearch<T>> createState() => _CampusSearchState<T>();
}

class _CampusSearchState<T> extends State<_CampusSearch<T>> {
  final _input = TextEditingController();
  Future<List<T>>? _results;
  String _keyword = '', _filter = 'all';

  void _search(String text, String filter) {
    setState(() {
      _keyword = text.trim();
      _filter = filter;
      _results = _keyword.isEmpty && filter == 'all' ? null : widget.search(_keyword, filter);
    });
  }

  @override
  void dispose() {
    _input.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      _SectionHeader(title: widget.heading),
      DropdownButtonFormField<String>(
        key:ValueKey(_filter), initialValue:_filter, decoration:InputDecoration(labelText:widget.filterLabel),
        items:widget.options.entries.map((e)=>DropdownMenuItem(value:e.key,child:Text(e.value))).toList(),
        onChanged:(value){ if(value!=null) _search(_input.text,value); },
      ),
      TextField(controller: _input, maxLength: 80, textInputAction: TextInputAction.search,
        decoration: InputDecoration(labelText: widget.label, hintText: widget.hint),
        onSubmitted: (text)=>_search(text,_filter)),
      Wrap(spacing: 8, children: [
        FilledButton(onPressed: () => _search(_input.text,_filter), child: const Text('Search')),
        TextButton(onPressed: () { _input.clear(); _search('','all'); }, child: const Text('Clear')),
      ]),
      const SizedBox(height: 14),
      FutureBuilder<List<T>>(
        future: _results,
        builder: (context, snapshot) {
          if (_results != null && snapshot.connectionState != ConnectionState.done) {
            return LinearProgressIndicator(semanticsLabel: 'Searching ${widget.noun}');
          }
          if (_results != null && snapshot.hasError) {
            return Column(children: [
              Text('Could not search ${widget.noun}.'),
              TextButton(onPressed: () => _search(_keyword,_filter), child: const Text('Retry')),
            ]);
          }
          final rows = _results == null ? widget.initial : snapshot.requireData;
          if (rows.isEmpty) {
            return _EmptyView(title: _results == null ? 'No ${widget.noun} yet' : 'No matching ${widget.noun}',
              detail: _results == null ? 'Published campus updates will appear here.' : 'Change your filters or clear the search.');
          }
          return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            if (rows.length == 100) Text('Showing up to 100 ${widget.noun}.'),
            ...rows.map(widget.card),
          ]);
        },
      ),
    ],
  );
}
