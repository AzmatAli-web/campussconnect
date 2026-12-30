import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import '../models/campus_models.dart';
import 'assignments.dart';
import 'study_plan.dart';

String _day(DateTime value)=>value.toIso8601String().substring(0,10);
DateTime _date(dynamic value){
  if(value is! String || !RegExp(r'^20\d\d-\d\d-\d\d$').hasMatch(value))throw const FormatException('Invalid planner date');
  final parsed=DateTime.parse('${value}T00:00:00Z');
  if(_day(parsed)!=value)throw const FormatException('Invalid planner date');
  return parsed;
}
final _uuid=RegExp(r'^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$');
void _validateRows(List<Json> assignments,List<Json> goals){
  if(assignments.length>60||goals.length>120)throw const FormatException('Planner backup supports 60 assignments and 120 goals.');
  final assignmentIds=<String>{},goalIds=<String>{};
  final weeks=<String,int>{};
  for(final row in assignments){
    final id=row['id'],title=row['title'],course=row['course'];
    if(id is! String||!_uuid.hasMatch(id)||!assignmentIds.add(id)||
      title is! String||title.trim().isEmpty||title.length>100||course is! String||course.length>40||
      !['high','medium','low'].contains(row['priority'])||row['done'] is! bool){
      throw const FormatException('Invalid assignment. Review titles, course lengths and dates.');
    }
    _date(row['due']);
  }
  for(final row in goals){
    final id=row['id'],title=row['title'],link=row['assignmentId'];
    final week=_date(row['week']);
    if(id is! String||!_uuid.hasMatch(id)||!goalIds.add(id)||title is! String||title.trim().isEmpty||title.length>100||
      row['done'] is! bool||week.weekday!=DateTime.monday||(link!=null&&(link is! String||!_uuid.hasMatch(link)))){
      throw const FormatException('Invalid weekly goal.');
    }
    final day=_day(week);
    weeks[day]=(weeks[day]??0)+1;
    if(weeks[day]!>12||weeks.length>52)throw const FormatException('Weekly goal limits exceeded.');
  }
}
class PlannerSnapshot {
  final List<Json> assignments,goals;
  final List<String?>? raw;
  final int revision;
  final bool hasBackup;
  final String? updatedAt;
  const PlannerSnapshot(this.assignments,this.goals,{this.raw,this.revision=0,this.hasBackup=true,this.updatedAt});
  String get summary=>'${assignments.length} assignments · ${goals.length} goals';

  factory PlannerSnapshot.fromCloud(Json value){
    final revision=value['revision'],hasBackup=value['hasBackup'];
    if(revision is! int||revision<0||hasBackup is! bool)throw const FormatException('Invalid cloud backup');
    final assignments=asJsonList(value['assignments']),goals=asJsonList(value['goals']);
    _validateRows(assignments,goals);
    if(!hasBackup&&(assignments.isNotEmpty||goals.isNotEmpty))throw const FormatException('Invalid cloud backup');
    return PlannerSnapshot(assignments,goals,revision:revision,hasBackup:hasBackup,updatedAt:value['updatedAt'] as String?);
  }
  static Future<PlannerSnapshot> read(String account) async {
    final prefs=await SharedPreferences.getInstance();await prefs.reload();
    final raw=[prefs.getString('assignments:$account'),prefs.getString('study-goals:$account')];
    return _fromLocal(raw);
  }
  static Future<PlannerSnapshot?> previous(String account) async {
    final prefs=await SharedPreferences.getInstance();await prefs.reload();
    final stored=prefs.getString('planner-before-cloud-restore:$account');
    if(stored==null)return null;
    final decoded=jsonDecode(stored);
    if(decoded is! List||decoded.length!=2||decoded.any((value)=>value!=null&&value is! String)){
      throw const FormatException('Invalid local recovery copy.');
    }
    return _fromLocal(decoded.cast<String?>());
  }
  static PlannerSnapshot _fromLocal(List<String?> raw){
    final assignments=[for(final row in asJsonList(jsonDecode(raw[0]??'[]'))) _assignmentWire(Assignment.fromJson(row))];
    final goals=[for(final row in asJsonList(jsonDecode(raw[1]??'[]'))) _goalWire(StudyGoal.fromJson(row))];
    _validateRows(assignments,goals);
    return PlannerSnapshot(assignments,goals,raw:raw);
  }
  static Json _assignmentWire(Assignment value)=>{'id':value.id,'title':value.title,'course':value.course,
    'due':_day(value.due),'priority':value.priority.name,'done':value.done};
  static Json _goalWire(StudyGoal value)=>{'id':value.id,'title':value.title,'week':_day(value.week),
    'assignmentId':value.assignmentId,'done':value.done};

  Future<void> restore(String account,PlannerSnapshot expected) async {
    if(!hasBackup)throw StateError('No cloud backup to restore.');
    _validateRows(assignments,goals);
    final current=await read(account);
    final before=current.raw!,old=expected.raw;
    if(old==null||before[0]!=old[0]||before[1]!=old[1])throw StateError('Local planner changed. Review and try again.');
    final prefs=await SharedPreferences.getInstance();
    final keys=['assignments:$account','study-goals:$account'];
    final newAssignments=[for(final row in assignments) Assignment(
      row['id'] as String,row['title'] as String,row['course'] as String,_date(row['due']),
      AssignmentPriority.values.byName(row['priority'] as String),row['done'] as bool).toJson()];
    final newGoals=[for(final row in goals) StudyGoal(row['id'] as String,row['title'] as String,
      _date(row['week']),row['assignmentId'] as String?,row['done'] as bool).toJson()];
    if(!await prefs.setString('planner-before-cloud-restore:$account',jsonEncode(before)))throw StateError('Unable to preserve local data.');
    try{
      if(!await prefs.setString(keys[0],jsonEncode(newAssignments))||
         !await prefs.setString(keys[1],jsonEncode(newGoals)))throw StateError('Restore failed');
    }catch(_){
      for(var i=0;i<keys.length;i++){
        if(before[i]==null){await prefs.remove(keys[i]);}else{await prefs.setString(keys[i],before[i]!);}
      }
      throw StateError('Restore failed. Previous copy saved in local recovery storage.');
    }
  }
}
