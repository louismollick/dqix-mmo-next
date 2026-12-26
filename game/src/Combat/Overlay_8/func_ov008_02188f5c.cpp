#include <globaldefs.h>
#include <std_library_functions.h>
#include "GameState/GameState.h"
#include "GameState/PlayerProfile.h"
#include "Memory/SafeAllocator.h"
#include "Graphics/BGLayer.h"
#include "Resource/StringList.h"



#define REG_DISPCNT (*(volatile unsigned int*)0x04000000)

struct TextWindowManager_0205cfd4;
struct BGLayer_02020cb8;
struct StringList_020727d8;
struct StringTable_0201099c_14;

struct Struct_ov005_0215840c_2
{
    char unknown_0_[0x3c];
    char name_3c_[0xc];
};

struct Struct_ov008_02188f5c_4
{
    unsigned char unknown_0_[6];
    char name_6_[0xb];
    unsigned char unknown_11_;
    unsigned short unknown_12_0_ : 14;
    unsigned short isInUse_13_6_ : 1;
    unsigned short unknown_13_7_ : 1;
    char unknown_14_[0x18];
};

struct Struct_ov008_02188f5c_2
{
    char unknown_0_[0x6c];
    PlayerProfile profile_6c_;
};

extern "C" void __clear(void* arg0, unsigned long arg1);
extern "C" void* func_0202ae18();
extern "C" void SaveMainBGControl_02074af4(void* save);
extern "C" void InitTextWindow_0204c684(void* textWindow);
extern "C" void func_020426bc(const char* arg0, char* arg1, int);
extern "C" void InitBattleRecords_ov008_021843f8(void* battleRecords);
extern "C" void SendBattleRecordsRequest_ov017_021d1014(signed char recipientIndex, int, int);
extern "C" void SendBattleRecords_ov017_021d1118(signed char recipientIndex, int, int, int);
extern "C" void InitTextWindowManager_0205cfd4(TextWindowManager_0205cfd4* windowManager);
extern "C" void ResetStringList_020727d8(StringList_020727d8* stringList);
extern "C" void func_ov008_02189228(void* arg0);
extern "C" Struct_ov005_0215840c_2* func_02053c6c(unsigned char* arg0);
extern "C" int IsLocalWirelessOn_0202b7d8(int*);

struct Struct_ov008_02188f5c_3
{
    char unknown_0_[0x10];
    unsigned char isMainSaved_10_;
    unsigned char isSubSaved_11_;
    unsigned int savedMainScreenLayers_14_;
    char windowManager_18_[0xbc];
    char bgLayers_d4_[2][0x20];
    char textWindow_114_[0xe0];
    void* pSpriteSet_1f4_;
    void* pMetatiles_1f8_;
    void* pSpriteList_1fc_;
    SafeAllocator bgAllocator_200_;
    SafeAllocator stringAllocator_214_;
    SafeAllocator battleRecordsAllocator_228_;
    SafeAllocator spriteAllocator_23c_;
    SafeAllocator profileStringAllocator_250_;
    SafeAllocator accoladeNameAllocator_264_;
    char stringList_278_[8];
    char profileStringList_280_[8];
    char accoladeNames_288_[0x18];
    char* pTextBuffer_2a0_;
    void* pCharacterData_2a4_;
    char battleRecords_2a8_[0xb48];
    Struct_ov008_02188f5c_4 unknown_df0_;
    PlayerProfile unknown_e1c_;
    unsigned char receivedFlags_e98_;
    signed char state_e99_;
    signed char step_e9a_;
    signed char viewState_e9b_;
    signed char viewStep_e9c_;
    int stringLoadTaskId_ea0_;
    int bgLoadTaskId_ea4_;
    int spriteLoadTaskId_ea8_;
    int profileStringsLoadTaskId_eac_;
    int profileScriptLoadTaskId_eb0_;
    int accoladeNamesLoadTaskId_eb4_;
    unsigned char isFinished_eb8_;
    signed char protagonistObjectIndex_eb9_;
    unsigned char isPalsMenuRequested_eba_;
    unsigned char isPalsListFull_ebb_;
    Struct_ov008_02188f5c_2* pGuest_ebc_;
    unsigned char isBattleRecordsVisible_ec0_0_ : 1;
    unsigned char isStringListLoaded_ec0_1_ : 1;
    unsigned char hasLoadedAccoladeNames_ec0_2_ : 1;
    unsigned char isForceClosed_ec0_3_ : 1;
    unsigned char unknown_ec0_4_ : 4;
    void* pProfileScript_ec4_;
    unsigned int profileScriptSize_ec8_;
};

// USA: InitBattleRecordsDialog_ov008_02188f5c
extern "C" ARM void InitBattleRecordsDialog_ov008_02188f5c(Struct_ov008_02188f5c_3* battleRecordsDialog, signed char protagonistObjectIndex, Struct_ov008_02188f5c_2* guest)
{
    GameState* gameState = GameState::GetInstance();
    func_0202ae18();
    battleRecordsDialog->isMainSaved_10_ = 0;
    battleRecordsDialog->isSubSaved_11_ = 0;
    SaveMainBGControl_02074af4(battleRecordsDialog);
    battleRecordsDialog->savedMainScreenLayers_14_ = (REG_DISPCNT & 0x1f00) >> 8;
    REG_DISPCNT = (REG_DISPCNT & ~0x1f00) | 0x100;
    InitTextWindowManager_0205cfd4((TextWindowManager_0205cfd4*)&battleRecordsDialog->windowManager_18_);
    ((BGLayer*)((BGLayer_02020cb8*)&battleRecordsDialog->bgLayers_d4_[0]))->Reset();
    ((BGLayer*)((BGLayer_02020cb8*)&battleRecordsDialog->bgLayers_d4_[1]))->Reset();
    InitTextWindow_0204c684(&battleRecordsDialog->textWindow_114_);
    ResetStringList_020727d8((StringList_020727d8*)&battleRecordsDialog->stringList_278_);
    ResetStringList_020727d8((StringList_020727d8*)&battleRecordsDialog->profileStringList_280_);
    ((StringList*)((StringTable_0201099c_14*)&battleRecordsDialog->accoladeNames_288_))->Reset();
    battleRecordsDialog->pSpriteSet_1f4_ = NULL;
    battleRecordsDialog->pMetatiles_1f8_ = NULL;
    battleRecordsDialog->pSpriteList_1fc_ = NULL;
    battleRecordsDialog->bgAllocator_200_.ResetAllocatorPointer();
    battleRecordsDialog->stringAllocator_214_.ResetAllocatorPointer();
    battleRecordsDialog->battleRecordsAllocator_228_.ResetAllocatorPointer();
    battleRecordsDialog->spriteAllocator_23c_.ResetAllocatorPointer();
    battleRecordsDialog->profileStringAllocator_250_.ResetAllocatorPointer();
    battleRecordsDialog->accoladeNameAllocator_264_.ResetAllocatorPointer();
    battleRecordsDialog->pTextBuffer_2a0_ = NULL;
    battleRecordsDialog->pCharacterData_2a4_ = NULL;
    InitBattleRecords_ov008_021843f8(&battleRecordsDialog->battleRecords_2a8_);
    func_ov008_02189228(&battleRecordsDialog->unknown_df0_);
    battleRecordsDialog->unknown_e1c_.birthYear_0_0_ = 2000;
    battleRecordsDialog->unknown_e1c_.birthMonth_1_4_ = 1;
    battleRecordsDialog->unknown_e1c_.birthDay_2_0_ = 1;
    battleRecordsDialog->unknown_e1c_.isBirthDateSet_3_4_ = 0;
    battleRecordsDialog->unknown_e1c_.speechStyle_2_5_ = 0;
    battleRecordsDialog->unknown_e1c_.isSpeechStyleSet_3_3_ = 0;
    battleRecordsDialog->unknown_e1c_.gender_3_1_ = 0;
    battleRecordsDialog->unknown_e1c_.isProfileSet_3_2_ = 0;
    battleRecordsDialog->unknown_e1c_.isTitleSet_3_5_ = 0;
    battleRecordsDialog->unknown_e1c_.isVocationTitle_3_6_ = 1;
    battleRecordsDialog->unknown_e1c_.isAgeShown_3_7_ = 0;
    battleRecordsDialog->unknown_e1c_.age_4_0_ = 0x1ff;
    battleRecordsDialog->unknown_e1c_.hasSeenIntroduction_7_6_ = 0;
    battleRecordsDialog->unknown_e1c_.locationId_5_1_ = 300;
    battleRecordsDialog->unknown_e1c_.titleId_6_3_ = 706;
    battleRecordsDialog->unknown_e1c_.messageText_8_[0] = 0;
    battleRecordsDialog->receivedFlags_e98_ = 0;
    battleRecordsDialog->state_e99_ = 0;
    battleRecordsDialog->step_e9a_ = 0;
    battleRecordsDialog->viewState_e9b_ = 0;
    battleRecordsDialog->viewStep_e9c_ = 0;
    battleRecordsDialog->stringLoadTaskId_ea0_ = -1;
    battleRecordsDialog->bgLoadTaskId_ea4_ = -1;
    battleRecordsDialog->spriteLoadTaskId_ea8_ = -1;
    battleRecordsDialog->profileStringsLoadTaskId_eac_ = -1;
    battleRecordsDialog->profileScriptLoadTaskId_eb0_ = -1;
    battleRecordsDialog->accoladeNamesLoadTaskId_eb4_ = -1;
    battleRecordsDialog->pProfileScript_ec4_ = NULL;
    battleRecordsDialog->profileScriptSize_ec8_ = 0;
    battleRecordsDialog->isFinished_eb8_ = 0;
    battleRecordsDialog->isPalsMenuRequested_eba_ = 0;
    battleRecordsDialog->isPalsListFull_ebb_ = 0;
    battleRecordsDialog->pGuest_ebc_ = guest;
    battleRecordsDialog->isBattleRecordsVisible_ec0_0_ = 1;
    battleRecordsDialog->isStringListLoaded_ec0_1_ = 0;
    battleRecordsDialog->hasLoadedAccoladeNames_ec0_2_ = 0;
    battleRecordsDialog->isForceClosed_ec0_3_ = 0;
    battleRecordsDialog->protagonistObjectIndex_eb9_ = protagonistObjectIndex;
    if (battleRecordsDialog->pGuest_ebc_ == NULL)
    {
        GameObject* partyMember = gameState->GetPartyMemberByIndex(protagonistObjectIndex);
        if (partyMember != NULL)
        {
            Struct_ov005_0215840c_2* memberData = func_02053c6c((unsigned char*)partyMember);
            if (memberData != NULL)
            {
                func_ov008_02189228(&battleRecordsDialog->unknown_df0_);
                char nameGlyphIndices[0xc];
                __clear(nameGlyphIndices, sizeof(nameGlyphIndices));
                func_020426bc(memberData->name_3c_, nameGlyphIndices, 1);
                memcpy(battleRecordsDialog->unknown_df0_.name_6_, nameGlyphIndices, sizeof(battleRecordsDialog->unknown_df0_.name_6_));
                battleRecordsDialog->unknown_df0_.isInUse_13_6_ = 1;
                if (IsLocalWirelessOn_0202b7d8((int*)func_0202ae18()))
                {
                    SendBattleRecordsRequest_ov017_021d1014(protagonistObjectIndex, 0, 0);
                    SendBattleRecords_ov017_021d1118(protagonistObjectIndex, 1, 1, 0);
                }
            }
        }
    }
    else
    {
        battleRecordsDialog->receivedFlags_e98_ = 0xff;
        memcpy(&battleRecordsDialog->unknown_e1c_, &battleRecordsDialog->pGuest_ebc_->profile_6c_, sizeof(PlayerProfile));
    }
}
