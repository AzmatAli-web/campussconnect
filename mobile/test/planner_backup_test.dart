import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:campusconnect_mobile/services/planner_backup.dart';

void main(){
 TestWidgetsFlutterBinding.ensureInitialized();
 const account='fixture-student';
 final a={'id':'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','title':'Private assignment','course':'CS',
  'due':'2027-01-10','priority':'high','done':false};
 final g={'id':'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','title':'Study','week':'2027-01-04',
  'assignmentId':a['id'],'done':false};
 test('web-compatible dates and linked goals survive Android restore',()async{
  SharedPreferences.setMockInitialValues({'assignments:other':'[]'});
  final before=await PlannerSnapshot.read(account);
  final cloud=PlannerSnapshot.fromCloud({'revision':1,'hasBackup':true,'assignments':[a],'goals':[g]});
  await cloud.restore(account,before);
  final next=await PlannerSnapshot.read(account);
  expect(next.assignments,[a]);expect(next.goals,[g]);
  final prefs=await SharedPreferences.getInstance();
  expect(prefs.getString('assignments:other'),'[]');
  expect(jsonDecode(prefs.getString('planner-before-cloud-restore:$account')!),[null,null]);
  await expectLater(cloud.restore(account,before),throwsStateError);
  final previous=await PlannerSnapshot.previous(account);
  await previous!.restore(account,next);
  expect((await PlannerSnapshot.read(account)).assignments,isEmpty);
  expect((await PlannerSnapshot.previous(account))!.assignments,[a]);
 });
 test('reject invalid dates and revisions before local changes',(){
  expect(()=>PlannerSnapshot.fromCloud({'revision':-1,'hasBackup':true,'assignments':[a],'goals':[g]}),throwsFormatException);
  expect(()=>PlannerSnapshot.fromCloud({'revision':1,'hasBackup':true,'assignments':[a],'goals':[ {...g,'week':'2027-01-05'} ]}),throwsFormatException);
 });
}
