#include "host.h"
#include <globaldefs.h>
#include "Graphics/SpriteAffineTransform.h"
#include "NitroSDK/Cache.h"
#include "NitroSDK/LoadToVRAM.h"
#include <std_library_functions.h>
#include "Graphics/OBJSpriteSet.h"




#define REGION(j,u) (u)

struct Struct_ov023_021dc520_2 { int unknown_0_; unsigned int unknown_4_0_:27; unsigned int isEquippableByMale_7_3_:1; unsigned int isEquippableByFemale_7_4_:1; unsigned int unknown_7_5_:3; };
struct Struct_020dee58 { Struct_ov023_021dc520_2* unknown_0_; int unknown_4_; unsigned int category_8_0_:4; unsigned int subcategory_8_4_:5; unsigned int unknown_9_1_:3; unsigned int unknown_9_4_:20; };
struct Struct_02075db0 { char unknown_0_[0x14]; void* pOAMEntries_14_; char unknown_18_[0xc]; int** pFrameTextureIndices_24_; char unknown_28_[0x34]; unsigned short textureCount_5c_; char unknown_5e_[2]; int currentFrameIndex_60_, animationIndex_64_; };
struct Struct_ov023_021dc520_3 { char unknown_0_[0x2a0]; char itemSpriteOAMEntries_2a0_[1]; };
struct Struct_ov023_021ffa0c { short stepsLeft_0_; short unknown_2_; short x_4_, y_6_; };
struct Struct_ov023_021ff9e0_6 { char unknown_0_[0x4c]; short starPulseCounter_4c_; char unknown_4e_[2]; unsigned char hasFiveStars_50_; };
struct Struct_ov023_021dc520 {
    char unknown_0_[0x4c];
    Struct_020dee58* pItemData_4c_;
    char unknown_50_[0x74];
    Struct_02075db0* pItemSprite_c4_;
    char unknown_c8_[REGION(0x60,0x64)];
    SpriteSet_0205ac40 spriteSet_12c_;
    Sprite_0205ac40_2 metatiles_180_[30];
    char unknown_630_[REGION(0xc4,0x144)];
    unsigned short flags_774_;
    char unknown_776_[5];
    signed char isEmbedded_77b_, isSubScreen_77c_;
    char unknown_77d_[0x1e];
    unsigned char unknown_79b_0_:1;
    unsigned char isShown_79b_1_:1;
    unsigned char unknown_79b_2_:6;
};
extern Struct_ov023_021ff9e0_6 data_ov023_021ff9e0;
extern Struct_ov023_021ffa0c data_ov023_021ffa0c[3];
extern unsigned char data_ov023_021fd565[2][2];
extern "C" void* func_0203bd08();
extern "C" Struct_ov023_021dc520_3* func_0203be40(void*);
extern "C" Struct_ov023_021dc520_3* func_0203be4c(void*);
extern "C" short GetItemIconIndex_020dee58(Struct_020dee58*);
extern "C" int DrawOBJSPRSprite_02075db0(Struct_02075db0*, int, int);
inline int inline_ov023_021dc520(int arg0) { return arg0 * 2; }
inline int inline_ov023_021dc520_2(Struct_020dee58* arg0) {
    return arg0->category_8_0_ <= 7;
}

// USA: DrawItemInfoPanelSprites_ov023_021dc520
extern "C" ARM void DrawItemInfoPanelSprites_ov023_021dc520(Struct_ov023_021dc520* panel) {
    if (panel->isEmbedded_77b_ == 1) {
        if (!panel->isShown_79b_1_ || !(panel->flags_774_ & 0x2000)) return;
    }
    if (!(panel->flags_774_ & 2) || !panel->pItemData_4c_) return;
    Sprite_0205ac40_2* metatile;
    Struct_ov023_021dc520_3* oamBuffer;
    if (panel->isSubScreen_77c_ == 0) {
        Struct_ov023_021dc520_3* mainOAMBuffer = func_0203be40(func_0203bd08());
        oamBuffer = mainOAMBuffer;
    } else {
        Struct_ov023_021dc520_3* subOAMBuffer = func_0203be4c(func_0203bd08());
        oamBuffer = subOAMBuffer;
    }
    if (data_ov023_021ff9e0.hasFiveStars_50_) {
        for (int i = 0; i < 3; ++i) {
            short stepsLeft = data_ov023_021ffa0c[i].stepsLeft_0_;
            Struct_ov023_021ffa0c* sparkle = &data_ov023_021ffa0c[i];
            int sparkleFrame = 0;
            float progress;
            if (i == 2) {
                progress = 0.0001f + (float)(20 - (stepsLeft - 3)) / 20.0f;
                if (progress < 0.2f) sparkleFrame = 1;
                else if (progress < 0.4f) sparkleFrame = 2;
                else if (progress < 0.6f) sparkleFrame = 3;
                else if (progress < 0.8f) sparkleFrame = 2;
                else if (progress < 1.0f) sparkleFrame = 1;
            } else {
                progress = 0.0001f + (float)(10 - (stepsLeft - 5)) / 10.0f;
                if (progress < 0.25f) sparkleFrame = 1;
                else if (progress < 0.75f) sparkleFrame = 2;
                else if (progress < 1.0f) sparkleFrame = 1;
            }
            if (sparkleFrame > 0) {
                if (sparkleFrame == 1) metatile = &panel->metatiles_180_[26];
                else if (sparkleFrame == 2) metatile = &panel->metatiles_180_[27];
                else metatile = &panel->metatiles_180_[28];
                int sparkleY = (sparkle->y_6_ + 10) << 12;
                int sparkleX = (sparkle->x_4_ + REGION(190,202)) << 12;
                metatile->position_14_[0] = sparkleX;
                metatile->position_14_[1] = sparkleY;
                metatile->oamIndex_22_ = i + 0x48;
                ((OBJSpriteSet*)(&panel->spriteSet_12c_))->DrawMetatile((OBJSpriteSet::Metatile*)(metatile));
            }
        }
    }
    if (!(panel->flags_774_ & 0x1000)) {
        int starX = REGION(191,203);
        unsigned char starIndex = 0;
        while (starIndex < panel->pItemData_4c_->unknown_9_1_) {
            metatile = &panel->metatiles_180_[21];
            int isFiveStar = 0;
            if (panel->pItemData_4c_->unknown_9_1_ == 5) {
                metatile = &panel->metatiles_180_[24];
                isFiveStar = 1;
                int pulseLevel = abs(20 - data_ov023_021ff9e0.starPulseCounter_4c_) - 5;
                if (pulseLevel < 0) pulseLevel = 0;
                else if (pulseLevel > 10) pulseLevel = 10;
                for (int i = 2; i <= 6; ++i) {
                    int colorLevel = pulseLevel + i * 3 - 14;
                    int red = (colorLevel * 10) / 10 + 14;
                    int greenBlue = (colorLevel * 3) / 10 + 29;
                    if (red > 31) red = 31;
                    if (greenBlue > 31) greenBlue = 31;
                    if (red < 0) red = 0;
                    if (greenBlue < 0) greenBlue = 0;
                    unsigned short color = red | (greenBlue << 5) | (greenBlue << 10);
                    host_window_tint(&color, color);
                    int colorOffset = inline_ov023_021dc520(i);
                    CleanInvalidateCacheRange((const void*)(&color), 2);
                    int paletteOffset = 0xe0 + colorOffset;
                    if (panel->isSubScreen_77c_ == 0) LoadToMainObjStandardPalette(&color, paletteOffset, 2);
                    else LoadToSubObjStandardPalette(&color, paletteOffset, 2);
                }
            }
            metatile->position_14_[0] = (starX + isFiveStar) << 12;
            metatile->position_14_[1] = (isFiveStar + 11) << 12;
            metatile->oamIndex_22_ = starIndex + 0x4c;
            ((OBJSpriteSet*)(&panel->spriteSet_12c_))->DrawMetatile((OBJSpriteSet::Metatile*)(metatile));
            starX += 8;
            ++starIndex;
        }
    }
    int iconIndex = GetItemIconIndex_020dee58(panel->pItemData_4c_);
    metatile = &panel->metatiles_180_[iconIndex + 1];
    metatile->position_14_[0] = REGION(0x18000,0x10000);
    metatile->position_14_[1] = 0x8000;
    metatile->oamIndex_22_ = 0x52;
    ((OBJSpriteSet*)(&panel->spriteSet_12c_))->DrawMetatile((OBJSpriteSet::Metatile*)(metatile));
    if (inline_ov023_021dc520_2(panel->pItemData_4c_)) {
        int isEquippableByMale = 0, isEquippableByFemale = 0;
        Struct_ov023_021dc520_2* equipData = panel->pItemData_4c_->unknown_0_;
        if (equipData) {
            if (equipData->isEquippableByMale_7_3_ == 1) isEquippableByMale = 1;
            if (equipData->isEquippableByFemale_7_4_ == 1) isEquippableByFemale = 1;
        }
        unsigned char genderMarkIndex = data_ov023_021fd565[isEquippableByMale][isEquippableByFemale];
        if (genderMarkIndex) {
            metatile = &panel->metatiles_180_[genderMarkIndex];
            metatile->position_14_[0] = REGION(0x9a000,0x90000);
            metatile->position_14_[1] = 0x8000;
            metatile->oamIndex_22_ = 0x53;
            ((OBJSpriteSet*)(&panel->spriteSet_12c_))->DrawMetatile((OBJSpriteSet::Metatile*)(metatile));
        }
        if (!(panel->flags_774_ & 8)) {
            func_0203bd08();
            panel->pItemSprite_c4_->pOAMEntries_14_ = oamBuffer->itemSpriteOAMEntries_2a0_;
            DrawOBJSPRSprite_02075db0(panel->pItemSprite_c4_, 0x1c, 0x34);
        }
    } else {
        if (!(panel->flags_774_ & 8)) {
            panel->pItemSprite_c4_->pOAMEntries_14_ = oamBuffer->itemSpriteOAMEntries_2a0_;
            DrawOBJSPRSprite_02075db0(panel->pItemSprite_c4_, 0x1c, 0x34);
        }
    }
}
