#include <globaldefs.h>
#include "Combat/Main/BattleActionData.h"
#include "Resource/ActionDataTables.h"
#include "std_library_functions.h"
struct Struct_ov000_021537b8_5 {char unknown_0_[0x22];unsigned short unknown_22_0_:12,enthrallKind_23_4_:2,unknown_23_6_:2;char unknown_24_[0x12];short transformMonsterId_36_;char unknown_38_[3];unsigned char unknown_3b_;};
struct GameObject {char unknown_0_[0x138];Struct_ov000_021537b8_5* unknown_138_;
char unknown1_13c_[20];
unsigned char* unknown_150_;};
class GameState {public:static GameState* GetInstance();GameObject* GetCombatantByIndex(int);};
struct Struct_ov000_0215767c_8 {char unknown_0_[0x1c];short drainedCombatantIndex_1c_,unknown_1e_;unsigned short unknown_20_;char unknown_22_[0xe];int pNext_30_;};
struct Struct_ov000_0215767c_9 {char unknown_0_[0xe];short unknown_e_;char unknown_10_[7];unsigned char indexCount_17_;char unknown_18_[0xc];};
struct Struct_ov000_0215767c_10 {unsigned short unknown_0_;char unknown_2_[7];unsigned char targetCount_9_;char unknown_a_;unsigned char unknown_b_0_:1,unknown_b_1_:7;char unknown_c_[4];Struct_ov000_0215767c_8* pFirstActor_10_;char unknown_14_[0x14];};
struct Struct_ov000_0215767c_2 {char unknown_0_[0x8e00];unsigned char unknown_8e00_;char unknown_8e01_[0x17];char* unknown_8e18_;char unknown_8e1c_[0x58];Struct_ov000_0215767c_9* pPlannedTargets_8e74_;char unknown_8e78_[8];unsigned char unknown_8e80_,plannedTargetCount_8e81_;char unknown_8e82_[0x14];unsigned char hasLostTension_8e96_;};
struct Struct_ov000_02182ae4 {short combatantIndices_0_[8];};struct Struct_ov000_02182a74 {short unknown_0_[4];};struct Struct_ov000_0215767c_3 {char unknown_0_[0x678];};
extern "C" GameObject* GetPartyMemberBaseByIndex_0200ff1c(GameState*,int);extern "C" GameObject* GetEnemyByIndex_0200fea4(GameState*,int);
extern "C" int func_ov000_02159c58(void*,int);extern "C" int func_0208555c(unsigned char*);struct Random;int NextRandomMax(Random*,int);
struct ModifiableCombatStats_02088418;extern "C" int CanBecomeInactive_02088418(ModifiableCombatStats_02088418*,int,int);extern "C" int HasTension_ov000_02157cc4(GameObject*);extern "C" void SetInactive_02088474(void*,int,int);
extern "C" int GetEnemyActionChoiceTiming_ov000_02159d94(void*, int);extern "C" void ResetActionChooser_0208a910(int*);struct Struct_02070b6c_3;extern "C" void* FindMonsterBattleData_02070fd0(Struct_02070b6c_3*,int);
struct Struct_0204887c;extern "C" void func_0204887c(Struct_0204887c*,char*);extern "C" BattleActionData* FindActionData_02079e2c(char*,int);
extern "C" void InitActionTarget_ov000_02157cdc(void*);extern "C" void* GetNextActionActor_ov000_0215e918(void*);extern "C" void func_02089758(unsigned char*);
extern "C" int IsInactive_ov000_02156050(GameObject*);extern "C" int IsConfused_ov000_021543f4(GameObject*);
struct BattleAction_ov000_0215767c_5;struct ActionTarget_ov000_0215767c_4;extern "C" void AppendActionTarget_ov000_021600cc(BattleAction_ov000_0215767c_5*,ActionTarget_ov000_0215767c_4*);
struct BattleAction_ov000_0215767c_7;struct ActionActor_ov000_0215767c_6;extern "C" void AppendActionActor_ov000_02160068(BattleAction_ov000_0215767c_7*,ActionActor_ov000_0215767c_6*);
extern "C" {
extern const Struct_ov000_02182ae4 gInitialActionActorIndices_ov000_02182c54,gInitialPickedTargetIndices_ov000_02182c64;extern const Struct_ov000_02182a74 gInitialPartyCombatantIndices_ov000_02182a74;
int CollectPartyCombatantIndices_ov000_0215e9fc(void*,short*,int,int);int func_ov000_02159cb4(void*,int);int IsCombatantIncapacitated_ov000_02155f9c(void*,int,int);
void func_ov024_021f73b8(Struct_ov000_0215767c_3*);void RunPartyMemberTactic_ov024_021f8f20(Struct_ov000_0215767c_3*,void*,int,Struct_ov000_0215767c_10*);
int TryEnthrallEnemy_ov000_0215704c(void*,int);int func_0208a91c(int*,void*,int,int*,short*);
int TryRecoverFromIncapacitatingEffect_ov000_0215833c(void*,int,Struct_ov000_0215767c_10*);int func_ov000_0215f67c(void*,int);
}
inline int inline_ov000_021537b8(int arg0){return (arg0>=0&&arg0<=3)?1:0;}
// USA: ResolveTurnAction_ov000_0215767c
extern "C" ARM void ResolveTurnAction_ov000_0215767c(Struct_ov000_0215767c_2* battle,Struct_ov000_0215767c_10* plannedAction,Struct_ov000_0215767c_10* action){
 GameState* gameState=GameState::GetInstance();ActionTables_02108e10* actionTables = GetActionTables_020797dc();int combatantIndex=(short)plannedAction->pFirstActor_10_->unknown_20_;GameObject* actor=GameState::GetInstance()->GetCombatantByIndex(combatantIndex);if(!actor)return;
 Struct_ov000_02182ae4 actorIndices(gInitialActionActorIndices_ov000_02182c54);signed char actorCount=0;bool isEnthralled=false;bool isPartyAction=false;battle->hasLostTension_8e96_=0;
 if(inline_ov000_021537b8(combatantIndex)){
  if(func_ov000_02159c58(battle,plannedAction->unknown_0_)){
   actorIndices.combatantIndices_0_[actorCount++]=combatantIndex;Struct_ov000_02182a74 partyIndices(gInitialPartyCombatantIndices_ov000_02182a74);int partyCount=CollectPartyCombatantIndices_ov000_0215e9fc(battle,partyIndices.unknown_0_,4,1);
   if(partyCount!=4)plannedAction->unknown_0_=func_ov000_02159cb4(battle,combatantIndex);
   else {isPartyAction=true;for(int i=0;i<partyCount;i++){int memberIndex=partyIndices.unknown_0_[i];if(actorIndices.combatantIndices_0_[0]!=memberIndex)actorIndices.combatantIndices_0_[actorCount++]=memberIndex;}}
  }else{
   actorIndices.combatantIndices_0_[actorCount++]=combatantIndex;GameObject* member=GetPartyMemberBaseByIndex_0200ff1c(gameState,combatantIndex);int hasBecomeInactive=0;
   if(member&&func_0208555c(member->unknown_150_)&&!IsCombatantIncapacitated_ov000_02155f9c(battle,combatantIndex,0)&&!NextRandomMax((Random*)battle,4)&&CanBecomeInactive_02088418((ModifiableCombatStats_02088418*)member->unknown_138_,9,0)){
    battle->hasLostTension_8e96_=HasTension_ov000_02157cc4(member);SetInactive_02088474(member->unknown_138_,9,0);hasBecomeInactive=1;
   }
   if(!hasBecomeInactive&&plannedAction->unknown_0_!=0x1f6){Struct_ov000_0215767c_3 tacticAI;func_ov024_021f73b8(&tacticAI);RunPartyMemberTactic_ov024_021f8f20(&tacticAI,battle,combatantIndex,plannedAction);}
  }
 }else{
  actorIndices.combatantIndices_0_[actorCount++]=combatantIndex;GameObject* enemy=GetEnemyByIndex_0200fea4(GameState::GetInstance(),combatantIndex);int actionChoiceTiming=GetEnemyActionChoiceTiming_ov000_02159d94(battle, combatantIndex);int isPlannedActionKept=1;
  if(TryEnthrallEnemy_ov000_0215704c(battle,combatantIndex))isEnthralled=true;
  else if(plannedAction->unknown_0_==0x1f7&&!IsCombatantIncapacitated_ov000_02155f9c(battle,combatantIndex,1))isPlannedActionKept=0;
  else if(actionChoiceTiming==2)isPlannedActionKept=0;
  if(!isPlannedActionKept){
   Struct_ov000_02182ae4 targetIndices(gInitialPickedTargetIndices_ov000_02182c64);int targetCount=0;int actionChooser;ResetActionChooser_0208a910(&actionChooser);
   plannedAction->unknown_0_=func_0208a91c(&actionChooser,battle,(unsigned short)combatantIndex,&targetCount,targetIndices.combatantIndices_0_);BattleActionData* actionData=FindActionData_02079e2c((char*)actionTables,(short)plannedAction->unknown_0_);
   if(actionData){while(actionData->effectType_18_5_==0x22){void* monsterBattleData=FindMonsterBattleData_02070fd0((Struct_02070b6c_3*)(battle->unknown_8e18_+0x684),actionData->transformMonsterId_30_);if(monsterBattleData){func_0204887c((Struct_0204887c*)enemy,(char*)monsterBattleData);enemy->unknown_138_->transformMonsterId_36_=actionData->transformMonsterId_30_;}
    memset(targetIndices.combatantIndices_0_,-1,16);targetCount=0;plannedAction->unknown_0_=func_0208a91c(&actionChooser,battle,(unsigned short)combatantIndex,&targetCount,targetIndices.combatantIndices_0_);actionData=FindActionData_02079e2c((char*)actionTables,(short)plannedAction->unknown_0_);if(!actionData)break;
   }}
   plannedAction->targetCount_9_=0;for(int i=0;i<targetCount;i++){Struct_ov000_0215767c_9* target=&battle->pPlannedTargets_8e74_[battle->plannedTargetCount_8e81_];InitActionTarget_ov000_02157cdc(target);target->unknown_e_=targetIndices.combatantIndices_0_[i];target->indexCount_17_=1;AppendActionTarget_ov000_021600cc((BattleAction_ov000_0215767c_5*)plannedAction,(ActionTarget_ov000_0215767c_4*)target);battle->plannedTargetCount_8e81_++;}
  }
 }
 for(signed char i=0;i<actorCount;i++){
  Struct_ov000_0215767c_8* actionActor=(Struct_ov000_0215767c_8*)GetNextActionActor_ov000_0215e918(battle);if(!actionActor)break;memset(actionActor,0,0x30);actionActor->drainedCombatantIndex_1c_=-1;actionActor->pNext_30_=0;int actorIndex=actorIndices.combatantIndices_0_[i];int hasRecovered=0;actionActor->unknown_20_=actorIndex;
  if(!isPartyAction)hasRecovered=TryRecoverFromIncapacitatingEffect_ov000_0215833c(battle,actorIndex,plannedAction);
  GameObject* combatant=GameState::GetInstance()->GetCombatantByIndex(actorIndex);if(combatant)func_02089758((unsigned char*)combatant->unknown_138_);
  if(!hasRecovered){
   if(IsCombatantIncapacitated_ov000_02155f9c(battle,actorIndex,0)){plannedAction->unknown_0_=0x1f7;plannedAction->targetCount_9_=0;if(IsInactive_ov000_02156050(actor))actor->unknown_138_->unknown_3b_|=2;}
   else if(isEnthralled){plannedAction->unknown_0_=0x1f7;plannedAction->targetCount_9_=0;if((unsigned char)actor->unknown_138_->enthrallKind_23_4_==1){battle->hasLostTension_8e96_=HasTension_ov000_02157cc4(actor);SetInactive_02088474(actor->unknown_138_,10,0);actor->unknown_138_->unknown_3b_|=2;}}
   else if(IsConfused_ov000_021543f4(actor)){plannedAction->unknown_0_=func_ov000_0215f67c(battle,actorIndex);plannedAction->targetCount_9_=0;}
  }
  AppendActionActor_ov000_02160068((BattleAction_ov000_0215767c_7*)action,(ActionActor_ov000_0215767c_6*)actionActor);battle->unknown_8e00_++;
 }
 action->unknown_0_=plannedAction->unknown_0_;action->unknown_b_0_=plannedAction->unknown_b_0_;
}
