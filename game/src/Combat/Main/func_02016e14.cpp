#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "GameState/GameState.h"
#include "Graphics/LightingManager.h"
#include "Graphics/Model3D.h"
#include "NitroSDK/Graphics3D/RenderConfig.h"
#include "Graphics/Vector.h"
#include "NitroSDK/Matrix.h"
#include "NitroSDK/Graphics.h"
#include "World/Object3D.h"

struct Struct_02016e14_2 { unsigned char unknown_0_; unsigned char unknown_1_; };

struct Struct_02016e14_3 { char unknown_0_[0xc]; unsigned char unknown_c_0_ : 4; unsigned char unknown_c_4_ : 4; };

struct Struct_02016e14_4 { short unknown_0_; short unknown_2_; Model3D* unknown_4_; };

struct Struct_02016e14_5 { short unknown_0_; short unknown_2_; short unknown_4_; unsigned short unknown_6_; };

struct Struct_02016e14_6 {
    char unknown_0_[0x8];
    struct Struct_02016e14_3* unknown_8_;
    char unknown1_c_[0x832 - 0xc];
    unsigned char unknown_832_;
    unsigned char unknown_833_;
    char unknown_834_[0x27dc - 0x834];
    struct Struct_02016e14_2 unknown_27dc_[0x20];
    unsigned char unknown_281c_;
};

struct Struct_02016e14 {
    unsigned short unknown_0_;
    unsigned short flags_2_;
    signed char alpha_4_0_ : 7;
    signed char unknown_4_7_ : 1;
    char unknown_5_;
    short rotation_6_;
    Vector3i position_8_;
    Vector3i scale_14_;
    struct Struct_02016e14_5* pPlacement_20_;
    struct Struct_02016e14_4* pResource_24_;
    char unknown_28_[0x4];
    struct Struct_02016e14* pFirstChild_2c_;
    struct Struct_02016e14* pNextSibling_30_;
    char unknown_34_[0x4];
    short currentRotation_38_;
    char unknown_3a_[0x54 - 0x3a];
    Object3D* pObject3D_54_;
};

extern "C" void func_02016d8c(void* arg0);
extern "C" void Mat3x3_WriteRotationY(Matrix3x3* arg0, int arg1, int arg2);

// USA: func_02016e14
extern "C" ARM void func_02016e14(struct Struct_02016e14_6* arg0, void* arg1, struct Struct_02016e14* arg2, int arg3) {
    GameState::GetInstance();
    LightingManager* var0 = LightingManager::GetInstance();
    struct Struct_02016e14_4* var1 = arg2->pResource_24_;
    struct Struct_02016e14_5* var2 = arg2->pPlacement_20_;
    int var3 = var0->timeOfDayIndex_;

    if ((arg0->unknown_832_ != 0 || arg0->unknown_833_ != 0) && arg0->unknown_8_ != NULL) {
        unsigned int var4 = arg0->unknown_8_->unknown_c_0_;
        if (var4 == 0 || var4 == 7 || arg0->unknown_833_ != 0) {
            if (!(var2->unknown_6_ & 0x10)) {
                if (var2->unknown_6_ & (1 << var3)) {
                    arg2->flags_2_ &= ~4;
                } else {
                    arg2->flags_2_ |= 4;
                }
            }
        }
    }

    Draw::diffuse(0x7fff7fff);

    Model3D* var5 = NULL;
    Object3D* var6 = NULL;
    int var7 = 0;
    if (arg3 == 0 && !(arg2->flags_2_ & 4) && var1 != NULL) {
        if (var1->unknown_0_ == 0) {
            var5 = var1->unknown_4_;
        } else if (var1->unknown_0_ == 2) {
            var6 = arg2->pObject3D_54_;
            if (var6 != NULL) {
                var5 = var6->pModel_;
            }
        }
    }

    if (var5 != NULL) {
        Nitro3DRenderConfig::SetObjectPosition(&arg2->position_8_);

        int var8 = arg2->rotation_6_;
        if (arg2->currentRotation_38_ != 0) {
            var8 = fix32ReduceAngle0To2Pi(var8 + arg2->currentRotation_38_);
        }
        fix32_t var9 = fix32cos(var8);
        fix32_t var10 = fix32sin(var8);
        Matrix3x3 var11;
        Mat3x3_WriteRotationY(&var11, var10, var9);
        func_02016d8c(&var11);

        Vector3i var12;
        var12.x = arg2->scale_14_.x;
        var12.y = arg2->scale_14_.y;
        var12.z = arg2->scale_14_.z;
        Nitro3DRenderConfig::SetObjectScale(&var12);

        if ((arg2->flags_2_ & 8) || arg2->unknown_4_7_ != 0) {
            var5->SetAlpha(arg2->alpha_4_0_);
        }

        if (var5->rawInternalModel_ != NULL) {
            LightingManager* var13 = LightingManager::GetInstance();
            var13->ApplyAmbientColorToModel(var5->rawInternalModel_);

            int var14 = 0;
            if (var1->unknown_0_ == 0) {
                Nitro3DRenderConfig::SubmitToFifo();
                var14 = var5->Draw(true);
            } else if (var1->unknown_0_ == 2) {
                var6->AdvanceEffects();
                var14 = var6->DrawSimple(true);
            }

            if (var14) {
                arg0->unknown_27dc_[arg0->unknown_281c_].unknown_0_ = (unsigned char)var2->unknown_2_;
                arg0->unknown_27dc_[arg0->unknown_281c_].unknown_1_ = (unsigned char)*(int*)arg1;
                arg0->unknown_281c_++;
            }
        }
    } else {
        var7 = 1;
    }
    if (arg2->pFirstChild_2c_ != NULL) {
        func_02016e14(arg0, arg1, arg2->pFirstChild_2c_, var7);
    }
    if (arg2->pNextSibling_30_ != NULL) {
        func_02016e14(arg0, arg1, arg2->pNextSibling_30_, arg3);
    }
}
