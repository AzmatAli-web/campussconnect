import mongoose from 'mongoose';
const {Schema}=mongoose;
// One document per account; Mongo's built-in unique _id index arbitrates creation.
const schema=new Schema({
 _id:{type:Schema.Types.ObjectId,required:true,immutable:true},
 universityId:{type:Schema.Types.ObjectId,required:true,immutable:true},
 revision:{type:Number,required:true,min:1},
 hasBackup:{type:Boolean,required:true},
 assignments:{type:[Schema.Types.Mixed],default:[]},
 goals:{type:[Schema.Types.Mixed],default:[]}
},{timestamps:true,collection:'planner_backups',versionKey:false});
export const PlannerBackup=mongoose.models.PlannerBackup??mongoose.model('PlannerBackup',schema);
