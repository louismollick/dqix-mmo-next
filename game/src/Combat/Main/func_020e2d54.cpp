#include <globaldefs.h>
#include "Graphics/Vector.h"
#include "NitroSDK/Graphics3D/RenderCommandCallbacks.h"
#include "NitroSDK/Graphics3D/Graphics3D.h"
#include "NitroSDK/Graphics3D/Internal.h"


#define REG_GXFIFO (*(volatile unsigned int*)0x04000400)
struct Struct_020e2d54 { unsigned short flags_0_; char unknown_2_[0xa]; int unknown_c_; };
struct Struct_020f2c14 {
    union {
        Vector4fix diagonal_0_[3];
        struct { int unknown1_0_[6]; Vector3fix yAxis_18_; Vector3fix zAxis_24_; };
    };
    Vector3fix translation_30_;
    char unknown_3c_[0xc];
};
extern char gOffsetBoneName_020ee9b8[];
extern int data_020ef0e8;
extern "C" void func_020e2fa8(int*, int, int, int);
extern "C" void* func_020e2fb0(void*);
static inline int inline_020e2d54(Struct_020e2d54* arg0) { SDK_NULL_ASSERT(arg0); return arg0->unknown_c_; }
static inline int inline_020e2d54_2(Vector3fix* arg0) { SDK_NULL_ASSERT(arg0); return arg0->z; }
static inline int inline_020e2d54_3(int arg0, int arg1) { int var0 = fix32_Divide(arg0, arg1); return var0; }

// USA: SendBillboardMatrix_020e2d54
extern "C" ARM void SendBillboardMatrix_020e2d54(int isFreeBillboard, Nitro3DRenderCommandHandler* handler, Struct_020f2c14* geometryCommands) {
    Matrix4x4 clipMatrix;
    Vector3fix scaling;
    Vector3fix boneOffset;
    if (!(handler->flags & 0x100)) {
        REG_GXFIFO = 0x151110;
        REG_GXFIFO = 0;
        while (func_020c54fc(&clipMatrix)) {}
        func_020e2fa8(&scaling.x, 0x1000, 0x1000, 0x1000);
        int xShift = 0;
        if (isFreeBillboard == 1) {
            scaling.x = Vector3fix_Length(&clipMatrix.rows[0].xyz);
            scaling.y = Vector3fix_Length(&clipMatrix.rows[1].xyz);
            scaling.z = Vector3fix_Length(&clipMatrix.rows[2].xyz);
        }
        if (isFreeBillboard == 1) {
            func_020e2fa8(&boneOffset.x, 0, 0, 0);
            Nitro3DModel* model = handler->context->model;
            Nitro3DNameList* boneList = (Nitro3DNameList*)func_020e2fb0(model);
            int boneIndex = boneList ? Nitro3D_GetNameListIndex((const Nitro3DNameList*)(boneList), (const char*)(gOffsetBoneName_020ee9b8)) : -1;
            if (boneIndex >= 0) {
                boneList = (Nitro3DNameList*)func_020e2fb0(model);
                Struct_020e2d54* bone;
                if (!boneList) goto missingBone;
                {
                    unsigned int* boneEntry;
                    if (boneList && (unsigned int)boneIndex < boneList->numEntries) {
                        unsigned char* boneEntryTable = (unsigned char*)boneList + boneList->offsetToDataStart;
                        unsigned short boneEntrySize = *(unsigned short*)boneEntryTable;
                        boneEntry = (unsigned int*)(boneEntryTable + 4 + boneEntrySize * boneIndex);
                    } else boneEntry = 0;
                    if (boneEntry) {
                        bone = (Struct_020e2d54*)((char*)boneList + *boneEntry);
                        goto foundBone;
                    }
                }
            missingBone:
                bone = 0;
            foundBone:
                if (!(bone->flags_0_ & 1)) {
                    boneOffset.z = FIX32_MULTIPLY(inline_020e2d54_2(&scaling), inline_020e2d54(bone));
                }
                if (fix32abs(clipMatrix.rows[3].z) >= 4) {
                    xShift = FIX32_MULTIPLY(inline_020e2d54_2(&boneOffset), inline_020e2d54_3(clipMatrix.rows[3].x, clipMatrix.rows[3].z));
                }
            }
        }
        geometryCommands->translation_30_.x = clipMatrix.rows[3].x + xShift;
        geometryCommands->translation_30_.y = clipMatrix.rows[3].y;
        geometryCommands->translation_30_.z = clipMatrix.rows[3].z;
        if (isFreeBillboard == 1) {
            geometryCommands->diagonal_0_[0].w = scaling.x;
            geometryCommands->diagonal_0_[1].w = scaling.y;
            geometryCommands->diagonal_0_[2].w = scaling.z;
        }
        if (isFreeBillboard == 0 && (clipMatrix.rows[1].y || clipMatrix.rows[1].z) && data_020ef0e8) {
            Vector3fix_Normalize(&clipMatrix.rows[1].xyz, &geometryCommands->yAxis_18_);
            geometryCommands->zAxis_24_.y = -geometryCommands->yAxis_18_.z;
            geometryCommands->zAxis_24_.z = geometryCommands->yAxis_18_.y;
            data_020ef0e8 = 0;
        }
        func_020ca430(geometryCommands, (void*)0x04000400, 0x48);
    }
    handler->flags |= 0x40;
}
