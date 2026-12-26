#include "Graphics/Draw.h"
#include <globaldefs.h>

enum { Enum_ov017_021960b8_2456 = 0x998, Enum_ov017_021960b8_6603 = 0x19cb, Enum_ov017_021960b8_13912 = 0x3658, Enum_ov017_021960b8_14076 = 0x36fc, Enum_ov017_021960b8_17192 = 0x4328, Enum_ov017_021960b8_244 = 0xf4 };

#include "GameState/GameState.h"
#include "Graphics/AtmosphericEffect.h"
#include "Graphics/LightingManager.h"
#include "NitroSDK/Matrix.h"
#include "Resource/Brightness.h"
#include "Input/Input.h"

struct QueueNode_02015438;
struct MessageWindow_020444e0;

struct Struct_020707c8 {
    unsigned char unknown_0_;
};

struct Struct_ov003_02174114 {
    char unknown_0_[Enum_ov017_021960b8_2456];
    int isOpen_998_;
    char textSoundType_99c_[Enum_ov017_021960b8_6603 - (Enum_ov017_021960b8_2456 + 4)];
    unsigned char unknown_19cb_;
};

struct Struct_ov017_021960b8 {
    unsigned int unknown_0_[2];
    char unknown_8_[Enum_ov017_021960b8_13912 - 0x8];
    unsigned char unknown_3658_;
    char unknown_3659_[Enum_ov017_021960b8_14076 - (Enum_ov017_021960b8_13912 + 1)];
    QueueNode_02015438** pTaskQueue_36fc_;
    char unknown_3700_[Enum_ov017_021960b8_17192 - (Enum_ov017_021960b8_14076 + 4)];
    unsigned char* unknown_4328_;
};

extern "C" void* GetColorFade_020704fc(void);
extern "C" void __clear(void* arg0, int arg1);
extern "C" void ResetGeometryEngine_020c52e8();
extern "C" void ResetMatrixStacks_020c5414();
extern "C" void WriteAndLoadViewMatrix_020c57d4(int, int, int, int, void*);
extern "C" void SetOrthographicProjection_020c5770(int, int, int, int, int, int, int, int, void*);
extern "C" void DrawTaskQueue2D_ov017_021a3b30(int);
extern "C" void UpdateColorFade_020707c8(Struct_020707c8*);
extern "C" int GetQueueHeadType_02046b24(QueueNode_02015438**);
extern "C" void DrawMessageWindow_020444e0(MessageWindow_020444e0*);
extern "C" void func_ov017_0219ad84(Struct_ov017_021960b8*);
extern "C" GameObject* GetPartyMemberBaseByIndex_0200ff1c(GameState*, int);
extern "C" void func_0205337c(GameObject*);
extern "C" unsigned char IsControllable_02039820(void*);
extern "C" int IsOnLadder_02039d7c(char*);
extern "C" void func_02096824(unsigned char*);
extern "C" int* GetNoticeQueue_020936f8();
extern "C" void DrawWirelessIconAndNotice_02093f68(char*);
extern "C" void* GetZone3D_02012fe4(void);
extern "C" void UpdateGameStateCamera_ov017_021959ec(void*);
extern "C" Struct_ov003_02174114* GetMessageWindow_020421a0();

extern Vector3fix gField2DCameraTarget_ov017_021d6408;
extern Vector3fix gField2DCameraUpVector_ov017_021d6414;
extern int gIsFieldTouchHeld_ov017_021d8340;
extern int data_ov017_021d8344;
extern int data_ov017_021d834c;
extern int data_ov017_021d8348;
extern int data_ov017_021d8350;

// USA: DrawField2D_ov017_021960b8
extern "C" ARM void DrawField2D_ov017_021960b8(Struct_ov017_021960b8* resources) {
    GameState* gameState = GameState::GetInstance();
    Struct_ov003_02174114* messageWindow = GetMessageWindow_020421a0();
    Struct_020707c8* colorFade = (Struct_020707c8*)GetColorFade_020704fc();
    GameObject* currentLeader = gameState->GetUnknownGameObject();
    gameState->GetTickCount();

    Vector3fix targetPosition = gField2DCameraTarget_ov017_021d6408;
    Vector3fix eyePosition;
    __clear(&eyePosition, sizeof(eyePosition));
    Vector3fix upDirection = gField2DCameraUpVector_ov017_021d6414;

    ResetGeometryEngine_020c52e8();
    ResetMatrixStacks_020c5414();
    Draw::mode(0);
    WriteAndLoadViewMatrix_020c57d4((int)&eyePosition, (int)&upDirection, (int)&targetPosition, 1, NULL);
    SetOrthographicProjection_020c5770(0, 0xc0000, 0, 0x100000, -0x400000, 0x400000, 0x400000, 1, NULL);
    Draw::mode(2);
    DrawTaskQueue2D_ov017_021a3b30((int)resources->pTaskQueue_36fc_);

    if (colorFade->unknown_0_ != 0) {
        UpdateColorFade_020707c8(colorFade);
    }

    if (GetQueueHeadType_02046b24(resources->pTaskQueue_36fc_) != 2 &&
        GetQueueHeadType_02046b24(resources->pTaskQueue_36fc_) != 3 &&
        GetQueueHeadType_02046b24(resources->pTaskQueue_36fc_) != 10) {
        if ((messageWindow->isOpen_998_ != 0 || messageWindow->unknown_19cb_ != 0) &&
            TestFlags04((GameResources*)(resources->unknown_0_), 0x8000) == 0) {
            DrawMessageWindow_020444e0((MessageWindow_020444e0*)messageWindow);
        }
        func_ov017_0219ad84(resources);
        if (TestFlags04((GameResources*)(resources->unknown_0_), 4) == 0) {
            for (int i = 0; i < 4; i++) {
                GameObject* member = GetPartyMemberBaseByIndex_0200ff1c(gameState, i);
                if (member != NULL && member->obj3D_.GetFlag(1) == 0) {
                    func_0205337c(member);
                }
            }
        }
    }

    if (TestFlags04((GameResources*)(resources->unknown_0_), 0x800) == 0) {
        LightingManager::GetInstance()->DrawBackgroundGradient();
    }

    if (TestFlags04((GameResources*)(resources->unknown_0_), 0x80) == 0 && resources->unknown_3658_ == 0 && currentLeader != NULL &&
        (IsControllable_02039820(currentLeader) != 0 || IsOnLadder_02039d7c((char*)currentLeader) != 0)) {
        if (g_touchInput.isRepeatValid_ != 0 && g_touchInput.currentReading_.isHeld != 0) {
            if (gIsFieldTouchHeld_ov017_021d8340 == 0) {
                gIsFieldTouchHeld_ov017_021d8340 = 1;
                g_touchInput.GetTouchPoint(&data_ov017_021d8344, &data_ov017_021d834c);
            }
            g_touchInput.GetTouchPoint(&data_ov017_021d8348, &data_ov017_021d8350);
        } else {
            gIsFieldTouchHeld_ov017_021d8340 = 0;
        }
        func_02096824(resources->unknown_4328_);
    }

    DrawWirelessIconAndNotice_02093f68((char*)GetNoticeQueue_020936f8());
    if (((AtmosphericEffectSet*)((char*)GetZone3D_02012fe4() + Enum_ov017_021960b8_244))->Draw()) {
        UpdateGameStateCamera_ov017_021959ec(resources);
    }
}
