#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "NitroSDK/Graphics3D/RenderConfig.h"
#include "Graphics/Vector.h"

struct NPCSpriteCache_02040468;
struct Struct_0203f2b0_2 {
    unsigned int unknown_0_;
    unsigned short textureFormat_4_, unknown_6_;
    unsigned char unknown_8_[0xc];
    unsigned int paletteVRAMOffset_14_;
};
struct Struct_0203f53c_2 {
    unsigned char unknown_0_[0x10];
    Struct_0203f2b0_2 spriteData_10_;
};
struct Struct_0203f53c_3 {
    unsigned char unknown_0_[0x10];
    unsigned int* pFrameTextureIndices_10_;
};
struct Struct_0203f53c_4 {
    unsigned short x, y, logWidth, logHeight;
    int size_8_;
    const unsigned char* data_c_;
};
struct Struct_0203f53c_5 {
    unsigned short width_0_, height_2_, numPieces_4_, unknown_6_;
    Struct_0203f53c_4* pPieces_8_;
};
struct Struct_0203f53c {
    NPCSpriteCache_02040468* pSpriteCache_0_;
    Vector3i position_4_;
    unsigned char unknown_10_[0xc];
    Vector3i scale_1c_;
    short slotIndex_28_;
    unsigned short tint;
    short alpha, polygon;
    unsigned char unknown_30_[0x44 - 0x30];
    unsigned int displayedAnimationIndex_44_, displayedFrameIndex_48_;
    int textureVRAMOffset_4c_;
    unsigned int flags_50_;
    int viewAngle_54_;
};
union Struct_020e79cc {
    struct { short unknown_0_, unknown_2_, unknown_4_, unknown_6_, unknown_8_, unknown_a_; } parameters_0_;
    unsigned int registerWords_0_[3];
};
extern "C" Struct_0203f53c_2* GetNPCSpriteSlot_02040468(NPCSpriteCache_02040468*, int);
extern "C" void* func_0203f1c8(unsigned char*, unsigned int);
extern "C" Struct_0203f53c_5* func_0203f354(Struct_0203f2b0_2*, unsigned int);
extern "C" void* func_0202ed74(void*);
extern "C" int func_020c56b0(int*);
extern "C" int GetCameraYaw_0202e7f0(void*);
extern "C" void func_020c51c0(int);
extern "C" void func_020ca528(const void*, void*);
extern "C" void func_02031278(void*);
extern "C" void func_02031234(int);
extern "C" void DrawNPCPiece(unsigned texture, unsigned palette, unsigned polygon, unsigned style,
    unsigned position, unsigned dimensions, unsigned bounds);
extern unsigned short gSpriteTextureSizes_020e79d8[];
extern Matrix3x3 gNPCSpriteRotationMatrix_020e79e8;
extern Vector3i gNPCSpriteScale_020e79c0;
extern Struct_020e79cc gInitialNPCSpriteBoxTestParameters_020e79cc;

static inline int inline_0203f53c(int arg0, int arg1) { return FIX32_MULTIPLY(arg0, arg1); }

// USA: DrawNPCSprite_0203f53c
extern "C" ARM int DrawNPCSprite_0203f53c(Struct_0203f53c* sprite, void* camera, int scaleFactor) {
    if (sprite->flags_50_ & 1) return 0;
    if (sprite->slotIndex_28_ < 0) return 0;
    Struct_0203f53c_2* slot = GetNPCSpriteSlot_02040468(sprite->pSpriteCache_0_, sprite->slotIndex_28_);
    if (!slot) return 0;
    Struct_0203f53c_3* animation = (Struct_0203f53c_3*)func_0203f1c8((unsigned char*)&slot->spriteData_10_, sprite->displayedAnimationIndex_44_);
    if (!animation) return 0;
    Struct_0203f53c_5* texture = func_0203f354(&slot->spriteData_10_, animation->pFrameTextureIndices_10_[sprite->displayedFrameIndex_48_]);
    if (!texture) return 0;
    if (!texture->pPieces_8_) return 0;
    Matrix3x3* inverseViewRotation = (Matrix3x3*)func_0202ed74(camera);
    int scaleX = inline_0203f53c(sprite->scale_1c_.x, scaleFactor);
    int scaleY = inline_0203f53c(sprite->scale_1c_.y, scaleFactor);
    int scaleZ = inline_0203f53c(sprite->scale_1c_.z, scaleFactor);
    int spriteHeight = texture->height_2_ * scaleY;
    Vector3i topPosition;
    topPosition.x = sprite->position_4_.x;
    topPosition.y = sprite->position_4_.y + spriteHeight;
    topPosition.z = sprite->position_4_.z;
    Nitro3DRenderConfig::SetObjectPosition(&topPosition);
    Matrix3x3 objectRotation = gNPCSpriteRotationMatrix_020e79e8;
    func_020ca528(&objectRotation, &g_nitro3DRenderConfig.objectRotationPosition);
    g_nitro3DRenderConfig.flags &= ~0xa4;
    Vector3i objectScale = gNPCSpriteScale_020e79c0;
    Nitro3DRenderConfig::SetObjectScale(&objectScale);
    Nitro3DRenderConfig::SubmitToFifo();
    Struct_020e79cc boxTest = gInitialNPCSpriteBoxTestParameters_020e79cc;
    boxTest.parameters_0_.unknown_2_ = -spriteHeight;
    boxTest.parameters_0_.unknown_8_ = spriteHeight;
    Draw::testBox(boxTest.registerWords_0_[0], boxTest.registerWords_0_[1], boxTest.registerWords_0_[2]);
    int boxTestResult;
    while (func_020c56b0(&boxTestResult) != 0) {}
    if (!boxTestResult) return 0;
    Draw::push();
    if (sprite->flags_50_ & 8) {
        int rollAngle = 0x6488 - sprite->viewAngle_54_;
        if (rollAngle >= 0x6488) rollAngle -= 0x6488;
        int pitchAngle = -(fix32abs(fix32cos(rollAngle)) >> 1);
        if (rollAngle < 0) {
            while (rollAngle * 8 < -0x3244) rollAngle += 0xc91;
            if (rollAngle < 0) rollAngle += 0x6488;
        } else {
            while (rollAngle * 8 >= 0x3244) rollAngle -= 0xc91;
            if (rollAngle < 0) rollAngle += 0x6488;
        }
        int pitchCos = fix32cos(pitchAngle + 0x6488);
        int pitchSin = fix32sin(pitchAngle + 0x6488);
        Matrix3x3 pitchRotation, pitchedViewRotation;
        Mat3x3_WriteRotationX(&pitchRotation, pitchSin, pitchCos);
        Mat3x3_Multiply(&pitchRotation, inverseViewRotation, &pitchedViewRotation);
        int pitchedPivotOffset = inline_0203f53c(texture->height_2_ * (scaleFactor == 0x1000 ? 0x800 : 0xc00), scaleX);
        Draw::translate(0, -pitchedPivotOffset, 0);
        func_020c51c0((int)&pitchedViewRotation);
        func_02031278((void*)rollAngle);
        Draw::translate(0, pitchedPivotOffset, 0);
    } else {
        int pivotOffset = inline_0203f53c(texture->height_2_ * (scaleFactor == 0x1000 ? 0x800 : 0xc00), scaleX);
        Draw::translate(0, -pivotOffset, 0);
        if (!(sprite->flags_50_ & 0x10)) func_020c51c0((int)inverseViewRotation);
        else func_02031234(GetCameraYaw_0202e7f0(camera));
        Draw::translate(0, pivotOffset, 0);
    }
    Draw::translate(((-texture->width_0_) * scaleX) >> 1, 0, 0);
    Draw::scale(scaleX, -scaleY, scaleZ);
    int i = 0;
    int pieceTextureOffset = sprite->textureVRAMOffset_4c_;
    Struct_0203f53c_4* piece = texture->pPieces_8_;
    for (; i < texture->numPieces_4_;) {
        unsigned palette = slot->spriteData_10_.paletteVRAMOffset_14_;
        int offset = pieceTextureOffset;
        if (palette >= 0x1f000) {
            // Generated guest sprites identify the pose by atlas coordinates.
            offset = (piece->data_c_[0] | piece->data_c_[1] << 8) << 3;
            if (slot->spriteData_10_.textureFormat_4_ == 2) palette >>= 1;
        }
        const unsigned format = slot->spriteData_10_.textureFormat_4_;
        const unsigned image = ((unsigned)offset >> 3) | (format << 26) | 0x60000000 |
            (piece->logWidth << 20) | (piece->logHeight << 23);
        const unsigned polygon = 0x80c0 | (sprite->polygon << 24) | (sprite->alpha << 16);
        const unsigned dimensions = gSpriteTextureSizes_020e79d8[piece->logWidth] |
            (gSpriteTextureSizes_020e79d8[piece->logHeight] << 16);
        DrawNPCPiece(image, palette >> (format == 2 ? 3 : 4), polygon,
            sprite->tint | ((sprite->flags_50_ & 6) << 16), piece->x | (piece->y << 16),
            dimensions, texture->width_0_ | (texture->height_2_ << 16));
        ++i;
        pieceTextureOffset += piece->size_8_;
        ++piece;
    }
    Draw::pop(1);
    return 1;
}
