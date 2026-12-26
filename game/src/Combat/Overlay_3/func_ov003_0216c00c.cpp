extern unsigned char g_fileScratchSpace[0x30000];
#include <globaldefs.h>
#include "GameState/PlayerProfile.h"
#include "Combat/Main/BattleList.h"
#include "Memory/SafeAllocator.h"
#include "World/Object3D.h"
#include "Grotto/Main/TreasureMapMetadata.h"
#include "Filesystem/FileIO.h"
#include "Resource/GameResources.h"
#include "Resource/Brightness.h"
#include "Resource/FontBankLoader.h"
#include "Filesystem/BackgroundLoader.h"
#include "GameState/GameState.h"
#include "Graphics/TextureArena.h"
#include "Resource/GameStrings.h"
#include "Resource/StringList.h"




struct Struct_01ff91ac_31;
struct Struct_0203d028_2 {
    int unknown_0_;
    int unknown_4_;
    struct Struct_0203d028_3* unknown_8_[0xe9];
};
struct Struct_0203d028_3 {
    unsigned short unknown_0_;
    char unknown_2_[0x132];
    struct BaseCombatStats* unknown_134_;
    struct ModifiableCombatStats* unknown_138_;
};

extern "C" int GetMessageWindow_020421a0();
extern "C" void* GetZone3D_02012fe4(void);
extern "C" void* func_0202ae18();
extern "C" void* func_020d6c00(void);
extern "C" void func_ov003_0216d8d4(char* arg0, int arg1, int arg2, int arg3, int arg4);
extern "C" int GetMessageChoice_020457e0(char* window);
extern "C" void ResetMessageWindow_02043204(char* window);
extern "C" void* AllocateRoundedSize_02012d88(AllocatorUnion* allocator, unsigned int size);
extern "C" void func_02012da4(AllocatorUnion*, void*);
extern "C" void StopCanvassingWireless_ov003_02170d38(char*);
class Struct_ov003_0216c00c;
extern "C" int func_ov003_021714a0(Struct_ov003_0216c00c* arg0);
extern "C" void func_ov003_02173c40(char* arg0);
extern "C" void func_ov003_021726f8(char* arg0, SafeAllocator* arg1);
extern "C" void VectorizedMemset(void*, int, int);
extern "C" void VectorizedInvertedMemcpy(void* arg0, void* arg1, int arg2);
extern "C" int UpdateSaveProgress_020aad1c(int progress, int scratchBuffer, int saveOptions, int isQuickSave);

extern "C" void StartTagMode_ov003_02170d88(void* tagMode);
extern "C" int func_ov003_021727c8(char* arg0);
extern "C" void CloseCanvassingScreen_ov003_02173d40(char* canvassingScreen);

extern "C" void GetCanvassMapAndChoosingFlag_020119f8(char*, void*);
extern "C" int IsLocalWirelessOn_0202b7d8(int*);
extern "C" void ClearCanvassMap_02011a40(char*);
extern "C" void* func_02053c6c(unsigned char*);
struct GameState;
extern "C" int GetTreasureMapCount_02011804(GameState*);
extern "C" void SetCanvassChoosingFlag_020119d8(void*);
extern "C" void func_ov017_021a9ff0(int arg0);
extern "C" void QueueProfileSettingsTask_ov017_021c1798(GameResources* gameResources, unsigned char isOpenedFromField);
int IsBrightnessTransitionActive(void* word);
struct Struct_02018300_3;
extern "C" void DisablePlayerControl_020397cc(Struct_02018300_3*, int);
extern "C" void SetGlobalFlags_020466e4(unsigned int* globalFlags, unsigned int mask);
void SetMainBrightness(void* obj, int a, int b);
void SetSubBrightness(void* obj, int a, int b);
struct GlobalFlags_02038598_4;
extern "C" void ClearGlobalFlags_020466f4(GlobalFlags_02038598_4*, unsigned int);
struct SaveProgress_020a9ea4;
extern "C" void ResetSaveProgress_020a9ea4(SaveProgress_020a9ea4*);
extern "C" void SetMusicVolume_0209c2e0(void* manager, int volume, int fadeDuration);
struct Struct_0209c3b4_2;
extern "C" void PlayMusic_0209c3b4(struct Struct_0209c3b4_2* manager, int musicIndex);
struct Struct_02059cfc_2;
struct Struct_02059cfc_3;
extern "C" void SetObject3DPositionFromVector_02059f38(Struct_02059cfc_2*, Struct_02059cfc_3*);
struct Struct_02033834;
extern "C" void SetFacingInstantly_02033874(Struct_02033834*, int);
struct TextureVRAMArea_0203d028;
extern "C" int func_ov017_021b1fa8(void* arg0);
extern "C" int func_ov017_021b1fb0(void* arg0);
extern "C" void* func_ov017_021b1fb8(void* arg0);
extern "C" int GetBattleRecords_020ac4c0(void* records);
struct Struct_020a03f8;
extern "C" void AddCanvassedGuestCount_020a03f8(Struct_020a03f8*, unsigned int);
extern "C" void SetBattleRecords_020ac494(void* records);
extern "C" void GetTreasureMaps_020ac760(void* treasureMaps);
extern "C" void SetTreasureMaps_020ac734(void* treasureMaps);
struct Struct_02011818;
extern "C" void SetTreasureMapRequest_02011818(void*, Struct_02011818*);
extern "C" void func_02011ab8(char*);
extern "C" void SetTreasureMapRequestName_02011a74(char*, unsigned int, char const*);

extern int gMusicManager_02109bf4;
extern AllocatorUnion gMainHeap_02114e20;
extern char gLegacyBossGiftModelPath_ov003_021801e0[];
extern char gLegacyBossGiftAnimationName_ov003_021801f8[];
extern char gLevelTextFormat_ov003_021801fc[];
extern char gLegacyBossMapNameFormat_ov003_02180201[];

struct Struct_ov003_0216c00c_2 { char unknown_0_[0x414]; unsigned char gender_414_0_:1; };
struct Struct_01ff91ac_32 { char unknown_0_[0x44]; };
struct Struct_ov003_0216c00c_3 { char unknown_0_[0x950]; int vocation_950_; };
struct Struct_ov003_0216c00c_4 { char unknown_0_[0x150]; struct Struct_ov003_0216c00c_3* pPartyMemberData_150_; };
struct Struct_ov003_0215d4fc { char unknown_0_[0x44]; struct Struct_01ff91ac_32 unknown_44_[2]; };
static inline struct Struct_ov003_0216c00c_2* inline_ov003_0216c00c(struct Struct_ov003_0215d4fc* arg0, int arg1) {
    return (struct Struct_ov003_0216c00c_2*)&arg0->unknown_44_[arg1];
}
struct Struct_ov003_0216c00c_6 { char unknown_0_[0x5400]; struct PlayerProfile profile_5400_; };
struct Struct_ov003_0216c00c_7 { char unknown_0_[0x29c]; struct Struct_ov003_0216c00c_6 unknown_29c_; };
static inline struct Struct_ov003_0216c00c_6* inline_ov003_0216c00c_2(void* arg0) { return &((struct Struct_ov003_0216c00c_7*)arg0)->unknown_29c_; }
struct Struct_ov003_0216c00c_8 { char unknown_0_[0xd]; unsigned char baseMusicIndex_d_0_:7; };
struct Struct_ov003_0216c00c_9 { char unknown_0_[10]; };
struct Struct_ov009_0218aa28 { int unknown_0_, unknown_4_, unknown_8_; ~Struct_ov009_0218aa28() {} };
struct Struct_ov003_0216c00c_10 { char unknown_0_[0xa64]; struct TreasureMapMetadata canvassMap_a64_; };
#define META(o) (&((struct Struct_ov003_0216c00c_10*)(o))->canvassMap_a64_)
static inline int inline_ov003_0216c00c_3(char* arg0) {
    return *(unsigned char*)(arg0 + 0x1000 + 8) == 5;
}

struct Struct_ov003_0216c00c_11 { char unknown_0_[0x1b34]; int unknown_1b34_; char unknown_1b38_[0x1b60 - 0x1b38]; unsigned char canCanvass_1b60_; };
struct Struct_01ff91ac_33 { char unknown_0_[0x840]; struct Struct_ov003_0216c00c_11 unknown_840_; };
static inline struct Struct_ov003_0216c00c_11* inline_ov003_0216c00c_4(void* arg0) { return &((struct Struct_01ff91ac_33*)arg0)->unknown_840_; }
static inline int inline_ov003_0216c00c_5(struct Struct_ov003_0216c00c_11* arg0) { return arg0->unknown_1b34_; }
static inline void inline_ov003_0216c00c_6(struct Struct_ov003_0216c00c_11* arg0, int arg1) { arg0->unknown_1b34_ = arg1; }
static inline unsigned char inline_ov003_0216c00c_7(struct Struct_ov003_0216c00c_11* arg0) { return arg0->canCanvass_1b60_; }
static inline void inline_ov003_0216c00c_8(struct Struct_ov003_0216c00c_11* arg0, unsigned char arg1) { arg0->canCanvass_1b60_ = arg1; }
// USA: UpdateInnReceptionCanvassing_ov003_0216c00c
extern "C" ARM void UpdateInnReceptionCanvassing_ov003_0216c00c(char* reception) {
    struct Struct_0203d028_2* gameState = (Struct_0203d028_2*)GameState::GetInstance();
    GameResources* gameResources = GetGameResources();
    char* messageWindow = (char*)GetMessageWindow_020421a0();
    void* zone = GetZone3D_02012fe4();
    void* wireless = func_0202ae18();
    void* globalFlags = func_020d6c00();

    short entryMode = *(short*)(reception + 0xa);
    if (entryMode == 1) {
        func_ov003_0216d8d4(reception, 0x41, -1, -1, -1);
        *(unsigned char*)(messageWindow + 0x1000 + 0x9b2) = 1;
        *(int*)(messageWindow + 0x99c) = 2;
        *(int*)(messageWindow + 0x998) = 1;
        *(short*)(reception + 6) = 3;
        *(short*)(reception + 0xa) = 0;
    } else if (entryMode == 2) {
        struct TreasureMapMetadata canvassMap;
        GetCanvassMapAndChoosingFlag_020119f8((char*)gameState, &canvassMap);
        if (canvassMap.GetMapType() != 0) {
            func_ov003_0216d8d4(reception, 0x4a, -1, -1, -1);
        } else {
            func_ov003_0216d8d4(reception, 0x43, -1, -1, -1);
        }
        *(short*)(reception + 6) = 0x12c;
        *(unsigned char*)(messageWindow + 0x1000 + 0x9b2) = 1;
        *(int*)(messageWindow + 0x99c) = 2;
        *(int*)(messageWindow + 0x998) = 1;
        *(short*)(reception + 0xa) = 0;
    }

    short step = *(short*)(reception + 6);
    if (step == 0) {
        if (inline_ov003_0216c00c_7(inline_ov003_0216c00c_4(zone)) == 0) {
            func_ov003_0216d8d4(reception, 0x47, -1, -1, -1);
            *(short*)(reception + 6) = 0x63;
        } else if (IsLocalWirelessOn_0202b7d8((int*)wireless) != 0) {
            func_ov003_0216d8d4(reception, 0x3f, -1, -1, -1);
            *(short*)(reception + 6) = 0x63;
        } else {
            func_ov003_0216d8d4(reception, 0x2b, -1, -1, -1);
            *(short*)(reception + 6) = 1;
            ClearCanvassMap_02011a40((char*)gameState);
        }
    } else if (step == 1) {
        if (*(int*)(messageWindow + 0x9a0) != 3) return;
        if ((&((struct Struct_ov003_0216c00c_7*)gameState)->unknown_29c_.profile_5400_)->isProfileSet_3_2_ != 0) {
            func_ov003_0216d8d4(reception, 0x2d, -1, -1, -1);
            *(short*)(reception + 6) = 3;
        } else {
            func_ov003_0216d8d4(reception, 0x2c, -1, -1, -1);
            *(short*)(reception + 6) = 2;
        }
    } else if (step == 2) {
        if (*(int*)(messageWindow + 0x9a0) != 0) return;
        if (GetMessageChoice_020457e0(messageWindow) == 1) {
            *(int*)(messageWindow + 0x998) = 1;
            func_ov003_0216d8d4(reception, 0x40, -1, -1, -1);
            *(short*)(reception + 6) = 3;
            struct Struct_0203d028_3* protagonist = (Struct_0203d028_3*)((GameState*)gameState)->GetProtagonist();
            if (protagonist != 0) {
                struct Struct_ov003_0216c00c_2* memberData = inline_ov003_0216c00c((struct Struct_ov003_0215d4fc*)func_02053c6c((unsigned char*)protagonist), 1);
                struct PlayerProfile* profile = &((struct Struct_ov003_0216c00c_7*)gameState)->unknown_29c_.profile_5400_;
                profile->gender_3_1_ = memberData->gender_414_0_;
                profile->speechStyle_2_5_ = memberData->gender_414_0_;
                struct PlayerProfile* profileForTitle = &inline_ov003_0216c00c_2(gameState)->profile_5400_;
                int titleStringBase = 20700;
                if (memberData->gender_414_0_ == 1) titleStringBase += 50;
                profileForTitle->titleId_6_3_ = titleStringBase - 20000 + ((struct Struct_ov003_0216c00c_4*)protagonist)->pPartyMemberData_150_->vocation_950_;
            }
        } else {
            ResetMessageWindow_02043204(messageWindow);
            *(short*)(reception + 4) = 7;
            *(short*)(reception + 6) = 0;
            QueueProfileSettingsTask_ov017_021c1798(gameResources, 0);
        }
    } else if (step == 3) {
        if (*(int*)(messageWindow + 0x9a0) != 0) return;
        *(int*)(messageWindow + 0x998) = 1;
        if (GetMessageChoice_020457e0(messageWindow) == 1) {
            if (GetTreasureMapCount_02011804((GameState*)gameState) != 0) {
                func_ov003_0216d8d4(reception, 0x4c, -1, -1, -1);
                *(short*)(reception + 6) = 0x64;
            } else {
                func_ov003_0216d8d4(reception, 0x5e, -1, -1, -1);
                *(short*)(reception + 6) = 0x12c;
            }
        } else {
            func_ov003_0216d8d4(reception, 0x2f, -1, -1, -1);
            *(short*)(reception + 6) = 0x67;
        }
    } else if (step == 0x67) {
        if (*(int*)(messageWindow + 0x9a0) != 3) return;
        *(int*)(messageWindow + 0x998) = 1;
        if (GetTreasureMapCount_02011804((GameState*)gameState) != 0) {
            func_ov003_0216d8d4(reception, 0x4d, -1, -1, -1);
            *(short*)(reception + 6) = 0x64;
        } else {
            func_ov003_0216d8d4(reception, 0x5e, -1, -1, -1);
            *(short*)(reception + 6) = 0x12c;
        }
    } else if (step == 0x64) {
        if (*(int*)(messageWindow + 0x9a0) != 0) return;
        *(int*)(messageWindow + 0x998) = 1;
        if (GetMessageChoice_020457e0(messageWindow) == 1) {
            func_ov003_0216d8d4(reception, 0x48, -1, -1, -1);
            *(short*)(reception + 6) = 0x12c;
        } else {
            func_ov003_0216d8d4(reception, 0x49, -1, -1, -1);
            *(short*)(reception + 6) = 0x65;
        }
    } else if (step == 4) {
        if (*(int*)(messageWindow + 0x9a0) != 0) return;
        *(int*)(messageWindow + 0x998) = 1;
        if (GetMessageChoice_020457e0(messageWindow) == 1) {
            func_ov003_0216d8d4(reception, 0x32, -1, -1, -1);
            *(short*)(reception + 6) = 0x63;
        } else if (GetTreasureMapCount_02011804((GameState*)gameState) != 0) {
            func_ov003_0216d8d4(reception, 0x39, -1, -1, -1);
            *(short*)(reception + 6) = 0x65;
        } else {
            func_ov003_0216d8d4(reception, 0x30, -1, -1, -1);
            *(short*)(reception + 6) = 5;
        }
    } else if (step == 0x65) {
        *(unsigned char*)(messageWindow + 0x1000 + 0x9ae) = 0;
        if (*(int*)(messageWindow + 0x9a0) != 0) return;
        ResetMessageWindow_02043204(messageWindow);
        *(short*)(reception + 4) = 7;
        *(short*)(reception + 6) = 0;
        SetCanvassChoosingFlag_020119d8(gameState);
        func_ov017_021a9ff0(0);
    } else if (step == 0x66) {
        if (*(int*)(messageWindow + 0x9a0) != 0) return;
        *(int*)(messageWindow + 0x998) = 1;
        if (GetMessageChoice_020457e0(messageWindow) == 1) {
            func_ov003_0216d8d4(reception, 0x32, -1, -1, -1);
            *(short*)(reception + 6) = 0x63;
        } else {
            func_ov003_0216d8d4(reception, 0x30, -1, -1, -1);
            *(short*)(reception + 6) = 5;
        }
    } else if (step == 5) {
        *(unsigned char*)(messageWindow + 0x1000 + 0x9ae) = 0;
        *(int*)(reception + 0x1000 + 0x408) += (int)((GameState*)gameState)->GetTickCount();
        if (*(int*)(messageWindow + 0x9a0) != 0) {
            if (*(int*)(reception + 0x1000 + 0x408) < 0x12c) return;
        }
        *(int*)(reception + 0x1000 + 0x408) = 0;
        ResetMessageWindow_02043204(messageWindow);
        SetMusicVolume_0209c2e0(&gMusicManager_02109bf4, 0, 0x12);
        StartTagMode_ov003_02170d88(reception + 0x7e0);
        struct TreasureMapMetadata canvassMap;
        GetCanvassMapAndChoosingFlag_020119f8((char*)gameState, &canvassMap);
        int mapType = canvassMap.GetMapType();
        if (mapType != 0) {
            *(unsigned char*)(reception + 0x9ad) = 1;
            META(reception)->DiscoveryStateAndMapTypeAndUnknown = canvassMap.DiscoveryStateAndMapTypeAndUnknown;
            *(struct Struct_ov003_0216c00c_9*)META(reception)->DiscoveredBy = *(struct Struct_ov003_0216c00c_9*)canvassMap.DiscoveredBy;
            *(struct Struct_ov003_0216c00c_9*)META(reception)->ClearedBy = *(struct Struct_ov003_0216c00c_9*)canvassMap.ClearedBy;
            META(reception)->Location = canvassMap.Location;
            META(reception)->TreasureDiscoveryFlags = canvassMap.TreasureDiscoveryFlags;
            META(reception)->QualityOrLegacyBossID = canvassMap.QualityOrLegacyBossID;
            META(reception)->LegacyBossLevel = canvassMap.LegacyBossLevel;
            META(reception)->SeedOrMinTurns = canvassMap.SeedOrMinTurns;
        } else {
            *(unsigned char*)(reception + 0x9ad) = 0;
        }
        void* block = AllocateRoundedSize_02012d88(&gMainHeap_02114e20, 0x13800);
        ((SafeAllocator*)(reception + 0x2d4 + 0x1000))->CreateTypeA(block, 0x13800);
        func_ov003_02173c40(reception + 0x31c + 0xc00);
        func_ov003_021726f8(reception + 0x31c + 0xc00, (SafeAllocator*)(reception + 0x2d4 + 0x1000));
        Struct_ov003_0216c00c* tagMode = (Struct_ov003_0216c00c*)(reception + 0x7e0);
        if (tagMode != 0) {
            *(Struct_ov003_0216c00c**)(reception + 0xfec) = tagMode;
        }
        SetGlobalFlags_020466e4((unsigned int*)func_020d6c00(), 0x10080);
        SetMainBrightness(gameResources, -16, 0x24);
        SetSubBrightness(gameResources, -16, 0x24);
        *(short*)(reception + 6) = 6;
    } else if (step == 6) {
        int isTagModeRunning;
        struct Struct_0203d028_3* currentLeader = (Struct_0203d028_3*)((GameState*)gameState)->GetUnknownGameObject();
        DisablePlayerControl_020397cc((Struct_02018300_3*)currentLeader, 1);
        if (IsBrightnessTransitionActive(gameResources) != 0) {
            if (inline_ov003_0216c00c_3(reception) == 0) return;
        }
        if (*(int*)(reception + 0x1000 + 0x3f0) > 0) {
            *(int*)(reception + 0x1000 + 0x3f0) -= 1;
        }
        if (inline_ov003_0216c00c_3(reception) == 0 && *(int*)(reception + 0x1000 + 0x3f0) == 0) {
            isTagModeRunning = func_ov003_021714a0((Struct_ov003_0216c00c*)(reception + 0x7e0));
            *(unsigned char*)(reception + 0x1000 + 0x3eb) = (unsigned char)isTagModeRunning;
            if ((isTagModeRunning & 0xff) == 0) {
                *(int*)(reception + 0x1000 + 0x3f0) = 0xb4;
            }
        }
        if (func_ov003_021727c8(reception + 0x31c + 0xc00) == 0) {
        *(unsigned char*)(reception + 0x1000 + 0x3eb) = 1;
        ClearGlobalFlags_020466f4((GlobalFlags_02038598_4*)func_020d6c00(), 0x10080);
        *(unsigned char*)(reception + 0x1000 + 0x3ee) = 0;
        *(unsigned char*)(reception + 0x1000 + 0x3ee) = *(unsigned char*)(reception + 0xff0);
        int hasLegacyBossMap = *(unsigned char*)(reception + 0xf13);
        *(unsigned char*)(reception + 0x1000 + 0x3ed) = *(unsigned char*)(reception + 0xfe0);
        StopCanvassingWireless_ov003_02170d38(reception + 0x7e0);
        CloseCanvassingScreen_ov003_02173d40(reception + 0x31c + 0xc00);
        void* block = ((SafeAllocator*)(reception + 0x2d4 + 0x1000))->GetSignedAllocator();
        if (block != 0) {
            ((SafeAllocator*)(reception + 0x2d4 + 0x1000))->Destroy();
            func_02012da4(&gMainHeap_02114e20, block);
        }
        int records[0x2c];
        GetBattleRecords_020ac4c0(records);
        AddCanvassedGuestCount_020a03f8((Struct_020a03f8*)records, *(unsigned char*)(reception + 0x1000 + 0x3ee));
        SetBattleRecords_020ac494(records);
        inline_ov003_0216c00c_6(inline_ov003_0216c00c_4(zone), *(unsigned char*)(reception + 0x1000 + 0x3ed) + inline_ov003_0216c00c_5(inline_ov003_0216c00c_4(zone)));
        if (hasLegacyBossMap != 0) {
            struct Struct_0203d028_3* currentLeader = (Struct_0203d028_3*)((GameState*)gameState)->GetUnknownGameObject();
            int i;
            for (i = 0; i < 4; i++) {
                if (i == *(short*)((char*)currentLeader + 4)) {
                    Struct_ov009_0218aa28 position = *(Struct_ov009_0218aa28*)((char*)currentLeader + 0x44);
                    Struct_ov009_0218aa28 rotation = *(Struct_ov009_0218aa28*)((char*)currentLeader + 0x50);
                    position.unknown_8_ += 0x1800;
                    SetObject3DPositionFromVector_02059f38((Struct_02059cfc_2*)currentLeader, (Struct_02059cfc_3*)&position);
                    SetFacingInstantly_02033874((Struct_02033834*)currentLeader, 0);
                } else {
                    void* partyMember = ((GameState*)gameState)->GetPartyMemberByIndex(i);
                    if (partyMember != 0) {
                        ((Object3D*)partyMember)->MakeHidden();
                    }
                }
            }
            *(short*)(reception + 6) = 0xd;
        } else {
            *(short*)(reception + 6) = 0xc;
        }
        }
    } else if (step == 7) {
        if (*(int*)(messageWindow + 0x9a0) != 3) return;
        unsigned char canvassedCount = *(unsigned char*)(reception + 0x1000 + 0x3ee);
        func_ov003_0216d8d4(reception, 0x35, -1, -1, canvassedCount);
        *(short*)(reception + 6) = 0x62;
    } else if (step == 8) {
        if (*(int*)(messageWindow + 0x9a0) != 3) return;
        if (*(unsigned char*)(reception + 0x1000 + 0x3ed) != 0) {
            *(unsigned char*)(reception + 0x1000 + 0x3ed) = 0;
            func_ov003_0216d8d4(reception, 0x42, -1, -1, -1);
        } else {
            unsigned char canvassedCount = *(unsigned char*)(reception + 0x1000 + 0x3ee);
            func_ov003_0216d8d4(reception, 0x35, -1, -1, canvassedCount);
        }
        *(short*)(reception + 6) = 0x62;
    } else if (step == 9) {
        if (*(int*)(messageWindow + 0x9a0) != 3) return;
        func_ov003_0216d8d4(reception, 0x36, -1, -1, -1);
        *(short*)(reception + 6) = 0x62;
    } else if (step == 0xa) {
        if (*(int*)(messageWindow + 0x9a0) != 3) return;
        func_ov003_0216d8d4(reception, 0x37, -1, -1, -1);
        *(short*)(reception + 6) = 8;
    } else if (step == 0xb) {
        if (*(int*)(messageWindow + 0x9a0) != 3) return;
        func_ov003_0216d8d4(reception, 0x38, -1, -1, -1);
        *(short*)(reception + 6) = 8;
    } else if (step == 0xc) {
        FontLoader_0208cb08* fontLoader = GetFontLoader_02094a00();
        struct Struct_0203d028_3* currentLeader = (Struct_0203d028_3*)((GameState*)gameState)->GetUnknownGameObject();
        if (currentLeader != 0) {
            DisablePlayerControl_020397cc((Struct_02018300_3*)currentLeader, 1);
        }
        RequestFontLoad_02094b34(fontLoader, 0x1f5, 0x66, 0, 0);
        if (UpdateFontLoad_02094b4c(fontLoader) == 0) return;
        if (IsBrightnessTransitionActive(gameResources) != 0) return;
        void* currentMap = *(void**)((char*)zone + 8);
        int musicIndex = ((struct Struct_ov003_0216c00c_8*)currentMap)->baseMusicIndex_d_0_;
        PlayMusic_0209c3b4((struct Struct_0209c3b4_2*)&gMusicManager_02109bf4, musicIndex);
        SetMusicVolume_0209c2e0(&gMusicManager_02109bf4, 0x7f, 0);
        if (*(unsigned char*)(reception + 0x1000 + 0x3e9) != 0) {
            *(int*)(messageWindow + 0x998) = 1;
            func_ov003_0216d8d4(reception, 0x4b, -1, -1, -1);
            *(short*)(reception + 6) = 0x62;
            return;
        }
        *(int*)(messageWindow + 0x998) = 1;
        func_ov003_0216d8d4(reception, 0x33, -1, -1, -1);
        unsigned char canvassedCount = *(unsigned char*)(reception + 0x1000 + 0x3ee);
        if (canvassedCount == 0) {
            *(short*)(reception + 6) = 9;
            goto phase2;
        }
        if (canvassedCount < 3) {
            inline_ov003_0216c00c_8(inline_ov003_0216c00c_4(zone), 0);
            *(short*)(reception + 6) = 0xa;
        } else {
            inline_ov003_0216c00c_8(inline_ov003_0216c00c_4(zone), 0);
            *(short*)(reception + 6) = 0xb;
        }
    }

phase2:;
    step = *(short*)(reception + 6);
    if (step == 0x12c) {
        if (*(int*)(messageWindow + 0x9a0) != 0) return;
        *(int*)(messageWindow + 0x998) = 1;
        if (GetMessageChoice_020457e0(messageWindow) == 1) {
            func_ov003_0216d8d4(reception, 0x32, -1, -1, -1);
            *(short*)(reception + 6) = 0x63;
        } else {
            ResetSaveProgress_020a9ea4((SaveProgress_020a9ea4*)(reception + 0xc + 0x1400));
            func_ov003_0216d8d4(reception, 0xc8, -1, -1, -1);
            *(short*)(reception + 6) = 0x12e;
            SetGlobalFlags_020466e4((unsigned int*)globalFlags, 0x80);
        }
        return;
    } else if (step == 0x12e) {
        *(unsigned char*)(messageWindow + 0x1000 + 0x9ae) = 0;
        *(unsigned char*)(reception + 0x1000 + 0x3ec) |= 4;
        BackgroundLoader::AddLockGlobal();
        if (UpdateSaveProgress_020aad1c((int)(reception + 0xc + 0x1400), (int)g_fileScratchSpace, 8, 0) == 1) {
            *(unsigned char*)(reception + 0x1000 + 0x3ec) &= ~4;
            func_ov003_0216d8d4(reception, 0xc9, -1, -1, -1);
            *(short*)(reception + 6) = 0x12f;
            BackgroundLoader::RemoveLockGlobal();
        }
        return;
    } else if (step == 0x12f) {
        ClearGlobalFlags_020466f4((GlobalFlags_02038598_4*)globalFlags, 0x80);
        if (*(int*)(messageWindow + 0x9a0) != 3) return;
        func_ov003_0216d8d4(reception, 0x30, -1, -1, -1);
        *(short*)(reception + 6) = 5;
        return;
    } else if (step == 0x130) {
        func_ov003_0216d8d4(reception, 0x30, -1, -1, -1);
        *(short*)(reception + 6) = 5;
        return;
    } else if (step == 0xd) {
        *(short*)(reception + 8) = 0;
        *(unsigned char*)(reception + 0x1000 + 0x3ec) |= 1;
        struct Struct_0203d028_3* currentLeader = (Struct_0203d028_3*)((GameState*)gameState)->GetUnknownGameObject();
        if (currentLeader != 0) {
            DisablePlayerControl_020397cc((Struct_02018300_3*)currentLeader, 1);
        }
        *(unsigned char*)(reception + 0x1000 + 0x3e9) = 1;
        *(short*)(reception + 6) = 0xe;
        return;
    } else if (step == 0xe) {
        ((SafeAllocator*)(reception + 0x2e8 + 0x1000))->ResetAllocatorPointer();
        void* chrBlock = AllocateRoundedSize_02012d88(&gMainHeap_02114e20, 0xc800);
        ((SafeAllocator*)(reception + 0x2e8 + 0x1000))->CreateTypeA(chrBlock, 0xc800);
        ((SafeAllocator*)(reception + 0x2e8 + 0x1000))->Reset();
        unsigned int chrFileSize;
        void* chrFileData = LoadFileIntoNewAllocation(gLegacyBossGiftModelPath_ov003_021801e0, &(*(SafeAllocator*)(reception + 0x2e8 + 0x1000)), &chrFileSize);
        if (chrFileData == 0) {
            *(short*)(reception + 6) = 0xf;
            return;
        }
        struct TextureVRAMArea_0203d028* textureArena = (struct TextureVRAMArea_0203d028*)((char (*)[0x70])gameResources->unknown_2cc_)[0x1c];
        ((TextureArena*)(textureArena))->Reset();
        ((TextureArena*)((char*)textureArena))->Restore();
        struct ObjectArchiveLoadInfo loadInfo;
        loadInfo.unk_0 = 0;
        loadInfo.unk_14 = 0;
        loadInfo.unk_18 = 0;
        loadInfo.packageID = 0;
        loadInfo.unk_10 = 0;
        loadInfo.allocator = (SafeAllocator*)(reception + 0x2e8 + 0x1000);
        loadInfo.fileData = chrFileData;
        loadInfo.unk_8 = chrFileSize;
        ((Object3D*)(reception + 0x33c + 0x1000))->LoadFromCHRArchive(&loadInfo);
        ((TextureArena*)((char*)textureArena))->Save();
        *(unsigned char*)(reception + 0x1000 + 0x3e8) = 1;
        ((Object3D*)(reception + 0x33c + 0x1000))->MaybeSetRegularAnimation(gLegacyBossGiftAnimationName_ov003_021801f8, 1);
        struct Struct_0203d028_3* currentLeader = (Struct_0203d028_3*)((GameState*)gameState)->GetUnknownGameObject();
        SetObject3DPositionFromVector_02059f38((Struct_02059cfc_2*)(reception + 0x33c + 0x1000), (Struct_02059cfc_3*)((char*)currentLeader + 0x44));
        ((Object3D*)(reception + 0x33c + 0x1000))->SetScale(&((Object3D*)currentLeader)->GetScale());
        SetBrightness(gameResources, 0, 0xa);
        *(short*)(reception + 6) = 0xf;
        return;
    } else if (step == 0xf) {
        if (IsBrightnessTransitionActive(gameResources) != 0) return;
        ((Object3D*)(reception + 0x33c + 0x1000))->AdvanceEffects();
        if (((Object3D*)(reception + 0x33c + 0x1000))->HasAnimationStopped() == 0) return;
        void* chrBlock = ((SafeAllocator*)(reception + 0x2e8 + 0x1000))->GetSignedAllocator();
        if (chrBlock != 0) {
            ((SafeAllocator*)(reception + 0x2e8 + 0x1000))->Destroy();
            func_02012da4(&gMainHeap_02114e20, chrBlock);
        }
        *(unsigned char*)(reception + 0x1000 + 0x3e8) = 0;
        void* legacyBossGift = *(void**)((char*)gameResources + 0x3b48);
        *(int*)(messageWindow + 0x998) = 1;
        int bossID = func_ov017_021b1fa8(legacyBossGift);
        int level = func_ov017_021b1fb0(legacyBossGift);
        func_ov003_0216d8d4(reception, 0x4f, bossID + 0x64, level, -1);
        *(short*)(reception + 6) = 0x10;
        return;
    } else if (step == 0x10) {
        if (*(int*)(messageWindow + 0x998) != 0) return;
        SetBrightness(gameResources, -16, 0x1e);
        *(short*)(reception + 6) = 0x11;
        return;
    } else if (step == 0x11) {
        if (IsBrightnessTransitionActive(gameResources) != 0) return;
        struct Struct_0203d028_3* currentLeader = (Struct_0203d028_3*)((GameState*)gameState)->GetUnknownGameObject();
        int i;
        for (i = 0; i < 4; i++) {
            if (i == *(short*)((char*)currentLeader + 4)) {
                Struct_ov009_0218aa28 position = *(Struct_ov009_0218aa28*)((char*)currentLeader + 0x44);
                Struct_ov009_0218aa28 rotation = *(Struct_ov009_0218aa28*)((char*)currentLeader + 0x50);
                position.unknown_8_ -= 0x1800;
                SetObject3DPositionFromVector_02059f38((Struct_02059cfc_2*)currentLeader, (Struct_02059cfc_3*)&position);
                SetFacingInstantly_02033874((Struct_02033834*)currentLeader, 0x323d);
            } else {
                void* partyMember = ((GameState*)gameState)->GetPartyMemberByIndex(i);
                if (partyMember != 0) {
                    ((Object3D*)partyMember)->MakeVisible();
                }
            }
        }
        SetBrightness(gameResources, 0, 0x1e);
        *(short*)(reception + 6) = 0x12;
        return;
    } else if (step == 0x12) {
        void* zone = GetZone3D_02012fe4();
        int musicIndex = (*(struct Struct_ov003_0216c00c_8**)((char*)zone + 8))->baseMusicIndex_d_0_;
        PlayMusic_0209c3b4((struct Struct_0209c3b4_2*)&gMusicManager_02109bf4, musicIndex);
        SetMusicVolume_0209c2e0(&gMusicManager_02109bf4, 0x7f, 0);
        if ((unsigned int)GetTreasureMapCount_02011804((GameState*)gameState) >= 0x63) {
            *(short*)(reception + 6) = 0x13;
            char* messageWindowForMapLimit = (char*)GetMessageWindow_020421a0();
            *(int*)(messageWindowForMapLimit + 0x998) = 1;
            func_ov003_0216d8d4(reception, 0x72, -1, -1, -1);
            *(int*)(messageWindow + 0x2c8) = 1;
        } else {
            void* gameResources = GetGameResources();
            struct Struct_0203d028_3* legacyBossGift = *(struct Struct_0203d028_3**)((char*)gameResources + 0x3000 + 0xb48);
            struct {
                unsigned char unknown_0_;
                char unknown_1_;
                struct TreasureMapMetadata unknown_2_[99];
            } treasureMaps;
            GetTreasureMaps_020ac760(&treasureMaps);
            unsigned char mapCount = treasureMaps.unknown_0_;
            struct TreasureMapMetadata* newMap = &treasureMaps.unknown_2_[mapCount];
            VectorizedMemset(newMap, 0, sizeof(struct TreasureMapMetadata));
            int bossID = func_ov017_021b1fa8(legacyBossGift);
            int level = func_ov017_021b1fb0(legacyBossGift);
            newMap->InitialiseAsLegacyBossMap(bossID, level);
            void* discoveredBy = func_ov017_021b1fb8(legacyBossGift);
            VectorizedInvertedMemcpy(discoveredBy, (char*)newMap + 1, 8);
            treasureMaps.unknown_0_ += 1;
            SetTreasureMaps_020ac734(&treasureMaps);
            *(short*)(reception + 6) = 0xc;
        }
        return;
    } else if (step == 0x13) {
        char* messageWindow = (char*)GetMessageWindow_020421a0();
        if (*(int*)(messageWindow + 0x998) != 0) return;
        int choice = GetMessageChoice_020457e0(messageWindow);
        if (choice == 0) {
            *(short*)(reception + 6) = 0xc;
            return;
        }
        if (choice != 1) return;
        void* gameResources = GetGameResources();
        struct Struct_0203d028_3* legacyBossGift = *(struct Struct_0203d028_3**)((char*)gameResources + 0x3000 + 0xb48);
        char mapView[0x28];
        VectorizedMemset(mapView, 0, 0x28);
        mapView[7] = 0;
        mapView[0x13] = 0;
        mapView[6] = 0;
        *(int*)(mapView + 0x20) = -1;
        mapView[0] = 2;
        mapView[1] = (char)func_ov017_021b1fa8(legacyBossGift);
        mapView[2] = (char)func_ov017_021b1fb0(legacyBossGift);
        *(short*)(mapView + 4) = 0;
        mapView[6] = 1;
        void* discoveredBy = func_ov017_021b1fb8(legacyBossGift);
        strcpy(mapView + 7, (char*)discoveredBy);
        SetTreasureMapRequest_02011818(gameState, (Struct_02011818*)mapView);
        const char* lvText = GetGameString((eGameString)(1011));
        int level = func_ov017_021b1fb0(legacyBossGift);
        char levelText[0x20];
        sprintf(levelText, gLevelTextFormat_ov003_021801fc, lvText, level);
        func_02011ab8((char*)gameState);
        short id = (short)(func_ov017_021b1fa8(legacyBossGift) + 0x45);
        const char* var140 = GetGameString((eGameString)(id));
        char buffer[0x40];
        sprintf(buffer, gLegacyBossMapNameFormat_ov003_02180201, var140, levelText);
        SetTreasureMapRequestName_02011a74((char*)gameState, 0, buffer);
        func_ov017_021a9ff0(1);
        *(short*)(reception + 6) = 0x14;
        return;
    } else if (step == 0x14) {
        void* gameResources = GetGameResources();
        void* menuTask = *(void**)((char*)gameResources + 0x3000 + 0xb4c);
        if (*((unsigned char*)menuTask + 2) == 0) {
            *(short*)(reception + 6) = 0xc;
        }
        return;
    } else if (step == 0x63) {
        if (*(int*)(messageWindow + 0x9a0) != 3) return;
        *(int*)(messageWindow + 0x998) = 1;
        func_ov003_0216d8d4(reception, 0x29, -1, -1, -1);
        *(short*)(reception + 6) = 0;
        *(short*)(reception + 4) = 2;
        *(short*)(reception + 6) = 0;
        return;
    } else if (step == 0x62) {
        if (*(int*)(messageWindow + 0x9a0) != 0 || *(int*)(messageWindow + 0x998) != 0) return;
        ResetMessageWindow_02043204(messageWindow);
        *(short*)(reception + 4) = 7;
        *(short*)(reception + 6) = 0;
    }
}
