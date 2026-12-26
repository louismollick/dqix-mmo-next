#include "host.h"
#include "Filesystem/BackgroundLoader.h"
#include "GameState/GameState.h"
#include "GameState/Field3b0.h"
#include "Memory/SafeAllocator.h"
#include "Resource/Brightness.h"
#include "NitroSDK/BGBases.h"
#include "NitroSDK/Matrix.h"
#include <globaldefs.h>
#include "Resource/GameResources.h"


struct GameObject;

struct Struct_ov003_0217bf78 {
    char unknown_0_[0x10];
    Vector3i target_10_;
    char unknown_1c_[0x70 - 0x1c];
    Vector3i orbit_70_;
    char unknown_7c_[0x21e - 0x7c];
    short savedFollowYaw_21e_;
};

struct Struct_ov003_0217bf78_2 {
    char unknown_0_[0x80];
    char enemyModel_80_[0x130 - 0x80];
    int modelLoadTaskId_130_;
    int enemyAppearanceBGLoadTaskId_134_;
    int scriptBGLoadTaskId_138_;
    int enemyAppearanceScriptLoadTaskId_13c_;
    unsigned char state_140_;
    signed char step_141_;
    char unknown_142_[2];
    Vector3i savedCameraTarget_144_;
    Vector3i savedCameraOrbit_150_;
    char unknown_15c_[0x160 - 0x15c];
    int pScrollingBackground_160_;
};

extern "C" void DisableCameraFollow_020a27a0(void *camera);
extern "C" void EnableCameraTurning_020a27ac(void *camera);
extern "C" int GetCameraYaw_0202e7f0(void *camera);
extern "C" int GetMessageWindow_020421a0();
extern "C" void ResetMessageWindow_02043204(char *window);
extern "C" void LoadEnemyAppearanceModel_ov003_0217c974(Struct_ov003_0217bf78_2 *legacyBossMapGift);
extern "C" void SetCameraOrbitFromArray_0202e694(void *camera, int *orbit);
extern "C" void SetGameObjectByIndex_0200fd38(GameState *gameState, int index, GameObject *object);
extern "C" void func_ov003_0217ca84(Struct_ov003_0217bf78_2 *arg0, unsigned short arg1);
extern "C" void func_020a64e8(void);
extern "C" void Set3DClearColorAndDepth_020c5588(int color, int alpha, int depth, int polygonId, int isFogEnabled);
extern "C" int func_ov003_0217c2a0(int arg0);
extern "C" void SetUpEnemyAppearanceBG_ov003_0217cb3c(Struct_ov003_0217bf78_2 *legacyBossMapGift, int isMainScreen, int isScriptBG);
extern "C" void LoadExtraSoundSet_0205ebc0(void *manager, int soundSetToLoad, int soundSet);

extern char gEnemyModelArchivePath_ov003_02180bef[];
extern char data_ov003_02180cf8[];
extern char data_ov003_02180d08[];
extern char gEnemyAppearanceBGPath_ov003_02180c07[];
extern Vector3i data_ov003_02180ce0;
extern int data_ov003_02180cec[3];
extern int gSoundEffectManager_02108760;

// USA: SetUpEnemyAppearance_ov003_0217bf78
extern "C" ARM void SetUpEnemyAppearance_ov003_0217bf78(Struct_ov003_0217bf78_2 *legacyBossMapGift) {
    BackgroundLoader *backgroundLoader = BackgroundLoader::GetInstance();
    GameResources *gameResources = GetGameResources();

    if (legacyBossMapGift->step_141_ == 0) {
        GameState *gameState          = GameState::GetInstance();
        legacyBossMapGift->modelLoadTaskId_130_            = backgroundLoader->QueueLoadFileInGP2(gEnemyModelArchivePath_ov003_02180bef, data_ov003_02180cf8, 0);
        legacyBossMapGift->scriptBGLoadTaskId_138_            = backgroundLoader->QueueLoadFile(data_ov003_02180d08, 0);
        legacyBossMapGift->enemyAppearanceBGLoadTaskId_134_            = backgroundLoader->QueueLoadFile(gEnemyAppearanceBGPath_ov003_02180c07, 0);
        Struct_ov003_0217bf78 *camera = (Struct_ov003_0217bf78*)func_020100bc(gameState);
        DisableCameraFollow_020a27a0(camera);
        EnableCameraTurning_020a27ac(camera);
        camera->savedFollowYaw_21e_ = GetCameraYaw_0202e7f0(camera);
        backgroundLoader->RemoveTask(legacyBossMapGift->enemyAppearanceScriptLoadTaskId_13c_);
        legacyBossMapGift->enemyAppearanceScriptLoadTaskId_13c_ = -1;
        legacyBossMapGift->step_141_++;
    } else if (legacyBossMapGift->step_141_ == 1) {
        if (!backgroundLoader->GetTaskStatus(legacyBossMapGift->modelLoadTaskId_130_)) return;
        if (IsBrightnessTransitionActive(gameResources)) return;
        if (backgroundLoader->GetDetailedTaskStatus(legacyBossMapGift->modelLoadTaskId_130_) != 2) {
            backgroundLoader->RemoveTask(legacyBossMapGift->modelLoadTaskId_130_);
            legacyBossMapGift->state_140_  = 4;
            legacyBossMapGift->step_141_ = 0;
        }
        GameState *sceneGameState = GameState::GetInstance();
        ResetMessageWindow_02043204((char *) GetMessageWindow_020421a0());
        LoadEnemyAppearanceModel_ov003_0217c974(legacyBossMapGift);
        Struct_ov003_0217bf78 *sceneCamera = (Struct_ov003_0217bf78*)func_020100bc(sceneGameState);
        legacyBossMapGift->savedCameraTarget_144_   = sceneCamera->target_10_;
        legacyBossMapGift->savedCameraOrbit_150_       = sceneCamera->orbit_70_;
        sceneCamera->target_10_       = data_ov003_02180ce0;
        SetCameraOrbitFromArray_0202e694(sceneCamera, data_ov003_02180cec);
        SetGameObjectByIndex_0200fd38(sceneGameState, 0xa0, (GameObject *) legacyBossMapGift->enemyModel_80_);
        func_ov003_0217ca84(legacyBossMapGift, 0);
        legacyBossMapGift->step_141_++;
    } else if (legacyBossMapGift->step_141_ == 2) {
        if (!backgroundLoader->GetTaskStatus(legacyBossMapGift->enemyAppearanceBGLoadTaskId_134_)) return;
        if (backgroundLoader->GetDetailedTaskStatus(legacyBossMapGift->enemyAppearanceBGLoadTaskId_134_) != 2) {
            backgroundLoader->RemoveTask(legacyBossMapGift->enemyAppearanceBGLoadTaskId_134_);
            legacyBossMapGift->state_140_  = 4;
            legacyBossMapGift->step_141_ = 0;
        }
        if (legacyBossMapGift->pScrollingBackground_160_ != 0) func_020a64e8();
        ((Object3D*)legacyBossMapGift->enemyModel_80_)->MakeHidden();
        Set3DClearColorAndDepth_020c5588(0, 0x1f, 0x7fff, 0, 0);
        *(volatile unsigned int *) 0x4000000 = (*(volatile unsigned int *) 0x4000000 & ~0x1f00) | 0x100;
        func_ov003_0217c2a0(1);
        legacyBossMapGift->step_141_++;
    } else if (legacyBossMapGift->step_141_ == 3) {
        if (!backgroundLoader->GetTaskStatus(legacyBossMapGift->scriptBGLoadTaskId_138_)) return;
        if (backgroundLoader->GetDetailedTaskStatus(legacyBossMapGift->scriptBGLoadTaskId_138_) != 2) {
            backgroundLoader->RemoveTask(legacyBossMapGift->scriptBGLoadTaskId_138_);
            legacyBossMapGift->state_140_  = 4;
            legacyBossMapGift->step_141_ = 0;
        }
        SetUpEnemyAppearanceBG_ov003_0217cb3c(legacyBossMapGift, 0, 0);
        unsigned short *screenEntry = (unsigned short *) GetSubBG0ScreenBase();
        host_map_row(nullptr, screenEntry, 0x1000, 0);
        for (int i = 0; i < 0x800; i++)
            *screenEntry++ = 0;
        *(volatile unsigned int *) 0x4001000 &= ~0x1f00;
        legacyBossMapGift->state_140_  = 2;
        legacyBossMapGift->step_141_ = 0;
        LoadExtraSoundSet_0205ebc0(&gSoundEffectManager_02108760, 0x8b, 0x8b);
    }
}
