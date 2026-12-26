#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "GameState/GameState.h"
#include "Graphics/LightingManager.h"
#include "NitroSDK/Graphics.h"
#include "World/Zone3D.h"
#include "World/Zone3DTypes.h"
#include "Resource/Brightness.h"
#include "NitroSDK/Graphics3D/Graphics3D.h"

struct Struct_0203dde0_2;
struct Struct_02057a10;
struct Struct_020a66a4_2;
struct Struct_020aca30;
struct Struct_0208f820;
struct Struct_0208f410_3;

extern "C" Zone3D* GetZone3D_02012fe4();
extern "C" Struct_02057a10* GetEffectManager_02057924();
extern "C" void* GetZoneAndSavedCamera_02010768(void* gameState);
extern "C" void DrawTaskQueue3D_ov017_021a3dcc(int queue);
extern "C" void DrawZone_02016874(Zone3D* zone);
extern "C" unsigned char GetGameMode_0200fb9c(char* gameState);
extern "C" int GetTitleState_0201201c(void* gameState);
extern "C" void DrawSubScreenDisplay_0202343c(void* display);
extern "C" Struct_0203dde0_2* GetNPCManager_0203cf4c();
extern "C" void func_0203de84(void* arg0);
extern "C" void UploadNPCSpriteTextures_0203dde0(Struct_0203dde0_2* npcManager);
extern "C" void* func_0202ae18(void);
extern "C" void DrawShadow_0208f87c(const void* position, int color, int scale, int alpha, int polygonId);
extern "C" void DrawWorldEffects_02057a10(Struct_02057a10* effectManager);
extern "C" void func_ov017_02196398(unsigned int* arg0);
extern "C" void func_020a66a4(Struct_020a66a4_2* arg0);
extern "C" void func_020aca30(Struct_020aca30* arg0);
extern "C" void func_ov017_021b8420(void* arg0);
extern "C" void func_ov017_021c164c(void* arg0);
extern "C" void func_ov017_021b65d8(void* arg0);
extern "C" void func_0208f820(Struct_0208f820* arg0);
extern "C" Struct_0208f410_3* GetFieldItemSpotMarkers_0208e9e8();
extern "C" void DrawFieldItemSpotMarkers_0208f410(Struct_0208f410_3* itemSpotMarkers);

struct Struct_ov017_02195bbc {
    unsigned int unknown_0_[2];
    char unknown1_8_[0x36d0 - 0x8];
    void* pSubScreenDisplay_36d0_;
    char unknown_36d4_[0x36fc - 0x36d4];
    int pTaskQueue_36fc_;
    char unknown_3700_[0x3718 - 0x3700];
    unsigned char* pBattleManager_3718_;
    char unknown_371c_[0x3b50 - 0x371c];
    unsigned char* unknown_3b50_;
    char unknown_3b54_[0x3b5c - 0x3b54];
    unsigned char* pBattleTransitionTask_3b5c_;
    char unknown_3b60_[0x4488 - 0x3b60];
    unsigned char isEffectDrawnFirst_4488_;
};

// USA: DrawField3D_ov017_02195bbc
extern "C" ARM void DrawField3D_ov017_02195bbc(Struct_ov017_02195bbc* gameResources) {
    Zone3D* shadowZone;
    Zone3D* zone;
    Struct_02057a10* effectManager;
    GameState* gameState;
    Zone3D** secondZoneSlot;
    Struct_0203dde0_2* npcManager;
    int polygonId;
    GameObject* eventObject;
    int i;
    unsigned short shadowColor;
    GameState* shadowGameState;

    gameState = GameState::GetInstance();
    zone = GetZone3D_02012fe4();
    effectManager = GetEffectManager_02057924();
    secondZoneSlot = (Zone3D**)GetZoneAndSavedCamera_02010768(gameState);

    if (IsBrightnessWithinValidRange((GameResources*)gameResources, false)) {
        DrawTaskQueue3D_ov017_021a3dcc(gameResources->pTaskQueue_36fc_);
        if (TestFlags04((GameResources*)(gameResources->unknown_0_), 2) == 0) {
            DrawZone_02016874(zone);
        }
    }
    if (GetGameMode_0200fb9c((char*)gameState) != 6 && GetTitleState_0201201c(gameState) != 5) {
        DrawSubScreenDisplay_0202343c(gameResources->pSubScreenDisplay_36d0_);
    }
    if (IsBrightnessOutsideValidRange((GameResources*)gameResources, false) != 0) {
        return;
    }

    Draw::mode(3);
    Draw::identity();

    if (GetGameMode_0200fb9c((char*)gameState) != 6 && GetTitleState_0201201c(gameState) != 5 &&
        TestFlags04((GameResources*)(gameResources->unknown_0_), 8) == 0) {
        npcManager = GetNPCManager_0203cf4c();
        func_0203de84(npcManager);
        UploadNPCSpriteTextures_0203dde0(npcManager);
    }
    if (GetGameMode_0200fb9c((char*)gameState) == 6 || GetTitleState_0201201c(gameState) == 5) {
        return;
    }

    if (*secondZoneSlot != NULL) {
        DrawZone_02016874(*secondZoneSlot);
    }

    if (TestFlags04((GameResources*)(gameResources->unknown_0_), 0x100) == 0) {
        shadowGameState = GameState::GetInstance();
        func_0202ae18();
        shadowZone = GetZone3D_02012fe4();
        shadowColor = shadowZone->substruct_c_.unknown_2c_;
        for (i = 0xa0; i <= 0xbf; i++) {
            eventObject = shadowGameState->GetMaybeWanderingMonsterByIndex(i);
            if (eventObject == NULL) continue;
            if (!eventObject->obj3D_.IsVisible()) continue;
            if (eventObject->obj3D_.GetFlag(0x10) != 0) continue;
            polygonId = 1;
            Model3D* model = eventObject->obj3D_.pModel_;
            if (model != NULL && model->rawInternalModel_ != NULL) {
                polygonId = Nitro3D_GetModelMaterialPolygonID((Nitro3DModel*)(model->rawInternalModel_), 0);
            }
            const Vector3fix& shadowPosition = eventObject->obj3D_.MaybeGetShadowSource();
            DrawShadow_0208f87c(&shadowPosition, shadowColor, 0x1000, shadowZone->substruct_c_.unknown_30_, polygonId);
        }
    }

    if (gameResources->isEffectDrawnFirst_4488_ != 0 && TestFlags04((GameResources*)(gameResources->unknown_0_), 0x20) == 0) {
        DrawWorldEffects_02057a10(effectManager);
    }
    func_ov017_02196398(gameResources->unknown_0_);
    if (TestFlags04((GameResources*)(gameResources->unknown_0_), 0x20000) == 0) {
        func_020a66a4((Struct_020a66a4_2*)gameResources);
    }
    if (TestFlags04((GameResources*)(gameResources->unknown_0_), 0x40000) == 0) {
        func_020aca30((Struct_020aca30*)gameResources);
    }
    if (gameResources->isEffectDrawnFirst_4488_ == 0 && TestFlags04((GameResources*)(gameResources->unknown_0_), 0x20) == 0) {
        DrawWorldEffects_02057a10(effectManager);
    }
    if (gameResources->pBattleManager_3718_[3] != 0) {
        func_ov017_021b8420(gameResources->pBattleManager_3718_);
    }
    if (gameResources->unknown_3b50_[3] != 0) {
        func_ov017_021c164c(gameResources->unknown_3b50_);
    }
    if (gameResources->pBattleTransitionTask_3b5c_[3] != 0) {
        func_ov017_021b65d8(gameResources->pBattleTransitionTask_3b5c_);
    }
    if (TestFlags04((GameResources*)(gameResources->unknown_0_), 2) == 0) {
        func_0208f820((Struct_0208f820*)zone->unk_2664);
    }
    LightingManager::GetInstance()->MaybeComputeHorizonPosition();
    DrawFieldItemSpotMarkers_0208f410(GetFieldItemSpotMarkers_0208e9e8());
}
