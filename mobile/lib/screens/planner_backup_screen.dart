import 'package:material_ui/material_ui.dart';
import '../services/campus_api.dart';
import '../services/planner_backup.dart';

class PlannerBackupScreen extends StatefulWidget {
  final CampusApi api;
  final String accountKey;
  const PlannerBackupScreen({super.key,required this.api,required this.accountKey});
  @override
  State<PlannerBackupScreen> createState()=>_PlannerBackupScreenState();
}
class _PlannerBackupScreenState extends State<PlannerBackupScreen> {
  PlannerSnapshot? cloud;
  bool busy=false,recoverable=false;
  @override
  void initState(){
    super.initState();
    checkRecovery();
  }
  Future<void> checkRecovery() async {
    try{
      final previous=await PlannerSnapshot.previous(widget.accountKey);
      if(mounted)setState(()=>recoverable=previous!=null);
    }catch(_){/* An invalid recovery copy is never applied. */}
  }
  String? error,notice;
  Future<void> run(Future<void> Function() work) async {
    if(busy)return;
    setState((){busy=true;error=null;notice=null;});
    try{await work();}
    on CampusApiException catch(e){
      if(mounted)setState((){
        if(['PLANNER_CONFLICT','NETWORK_TIMEOUT','NETWORK_FAILURE'].contains(e.code))cloud=null;
        error=e.message;
      });
    }catch(e){
      if(mounted)setState(()=>error=e is FormatException?e.message.toString():e is StateError?e.message.toString():'Planner backup failed.');
    }finally{if(mounted)setState(()=>busy=false);}
  }
  Future<bool> confirm(String text) async => await showDialog<bool>(context:context,builder:(dialog)=>AlertDialog(
    title:const Text('Confirm planner change'),content:Text(text),actions:[
      TextButton(onPressed:()=>Navigator.pop(dialog,false),child:const Text('Cancel')),
      FilledButton(onPressed:()=>Navigator.pop(dialog,true),child:const Text('Continue')),
    ]))??false;
  Future<void> refresh() async =>run(()async{
    final next=PlannerSnapshot.fromCloud(await widget.api.plannerBackup());
    if(mounted)setState(()=>cloud=next);
  });
  Future<void> backup() async =>run(()async{
    final local=await PlannerSnapshot.read(widget.accountKey);
    if(!mounted||!await confirm('Save ${local.summary} and replace the previous cloud copy?'))return;
    if(!mounted)return;
    final next=PlannerSnapshot.fromCloud(await widget.api.savePlannerBackup(cloud!.revision,local.assignments,local.goals));
    if(mounted)setState((){cloud=next;notice='Cloud backup saved. Local data was not changed.';});
  });
  Future<void> restore() async =>run(()async{
    final local=await PlannerSnapshot.read(widget.accountKey);
    if(!mounted||!await confirm('Replace ${local.summary} on this device with ${cloud!.summary} from the cloud?'))return;
    if(!mounted)return;
    await cloud!.restore(widget.accountKey,local);
    if(mounted)setState((){recoverable=true;notice='Planner restored. Return to Overview to see your changes.';});
  });
  Future<void> recover() async =>run(()async{
    final previous=await PlannerSnapshot.previous(widget.accountKey);
    if(previous==null)throw StateError('No previous device copy is available.');
    final local=await PlannerSnapshot.read(widget.accountKey);
    if(!mounted||!await confirm('Replace ${local.summary} with the previous device copy (${previous.summary})? The cloud copy is unchanged.'))return;
    if(!mounted)return;
    await previous.restore(widget.accountKey,local);
    if(mounted)setState(()=>notice='Previous device copy restored. The cloud copy is unchanged.');
  });
  Future<void> clear() async =>run(()async{
    if(!await confirm('Remove the cloud copy? Your local assignments and goals will remain.'))return;
    if(!mounted)return;
    final next=PlannerSnapshot.fromCloud(await widget.api.clearPlannerBackup(cloud!.revision));
    if(mounted)setState((){cloud=next;notice='Cloud backup cleared.';});
  });
  @override
  Widget build(BuildContext context)=>Scaffold(
    appBar:AppBar(title:const Text('Planner backup')),
    body:ListView(padding:const EdgeInsets.all(16),children:[
      const Text('Copy personal assignments and weekly goals between signed-in devices. This is a manual backup, not automatic sync. Study blocks and notes remain local.'),
      const SizedBox(height:16),
      Text(cloud==null?'Check your cloud copy first.':cloud!.hasBackup?'Cloud: ${cloud!.summary} · revision ${cloud!.revision}':'No cloud backup saved.'),
      if(cloud?.updatedAt!=null)Text('Updated: ${cloud!.updatedAt}'),
      const SizedBox(height:12),
      OutlinedButton(onPressed:busy?null:refresh,child:const Text('Check cloud backup')),
      FilledButton(onPressed:busy||cloud==null?null:backup,child:const Text('Save to cloud')),
      OutlinedButton(onPressed:busy||cloud?.hasBackup!=true?null:restore,child:const Text('Restore to this device')),
      TextButton(onPressed:busy||cloud?.hasBackup!=true?null:clear,child:const Text('Clear cloud backup')),
      if(recoverable)OutlinedButton(onPressed:busy?null:recover,child:const Text('Restore previous device copy')),
      if(busy)const LinearProgressIndicator(),
      if(error!=null)Text(error!),if(notice!=null)Text(notice!),
    ]),
  );
}
