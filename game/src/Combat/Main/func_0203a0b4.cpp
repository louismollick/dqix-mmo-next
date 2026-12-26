#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "GameState/GameState.h"
#include "NitroSDK/Graphics.h"
#include "Graphics/SPRSprite.h"

struct Struct_02015ef4 { unsigned int unknown_0_[3]; };

struct SPRSprite_0203a46c {
    char unknown_0_[0x1c];
    int positionX_1c_;
    int positionY_20_;
    int positionZ_24_;
};

extern "C" int func_020100bc(GameState*);
extern "C" void func_0202ec84(void*, struct Struct_02015ef4*, int*, int*);
extern "C" void SetSPRSpritePosition_0203a46c(struct SPRSprite_0203a46c*, int, int, int);
extern "C" void SetSPRSpriteScale_0203a47c(unsigned int*, unsigned int, unsigned int, unsigned int);

extern const int gNumberPopupDigitScaleBoosts_020e7830[5];

struct Struct_0203a0b4_2 {
    struct SPRSprite_0203a46c sprite_0_;
    char unknown_28_[0x82 - 0x28];
    short alpha_82_;
    char unknown_84_[0x88 - 0x84];
};

struct Struct_0203a0b4_3 {
    unsigned short number_0_;
    short offsetY_2_;
    signed char offsetX_4_;
    signed char framesLeft_5_;
    unsigned char digitCount_6_;
    unsigned char kind_7_;
    short unknown_8_;
    short frameScale_a_;
    struct Struct_02015ef4 worldPosition_c_;
};

struct Struct_0203a0b4 {
    struct Struct_0203a0b4_2 digitSprites_0_[5];
    struct Struct_0203a0b4_2 frameSprites_2a8_[5];
    struct Struct_0203a0b4_3 popups_550_[16];
    int headIndex_6d0_;
    int tailIndex_6d4_;
};

// USA: DrawBattleNumberPopups_0203a0b4
extern "C" ARM void DrawBattleNumberPopups_0203a0b4(struct Struct_0203a0b4* popups) {
    int digitX;
    int alpha;
    int popupIndex;
    struct Struct_0203a0b4_3* popup;
    int frameX;
    int digitDepth;
    int digitIndex;
    void* camera = (void*)func_020100bc(GameState::GetInstance());
    if (camera == 0) return;
    popupIndex = popups->headIndex_6d0_;
    while (popupIndex != popups->tailIndex_6d4_) {
        popup = &popups->popups_550_[popupIndex];
        alpha = popup->framesLeft_5_ - 5;
        alpha = alpha <= 4 ? alpha * 7 : 31;
        if (popup->framesLeft_5_ < 35 && alpha > 0) {
            int kind = popup->kind_7_;
            int remainingNumber = popup->number_0_;
            digitDepth = 1;
            int screenX, screenY;
            func_0202ec84(camera, &popup->worldPosition_c_, &screenX, &screenY);
            screenX += popup->offsetX_4_;
            screenY = screenY + popup->offsetY_2_ - 20;
            if (screenX < 16) screenX = 16;
            if (screenX > 240) screenX = 240;
            frameX = screenX;
            if (screenY < 16) screenY = 16;
            if (screenY > 176) screenY = 176;
            int popupY = screenY;
            digitX = frameX + (popup->digitCount_6_ * 8 / 2 - 8);
            screenX = digitX;
            digitIndex = popup->digitCount_6_ - 1;
            while (remainingNumber > 0) {
                bool isDigitShown = true;
                int boostOffsetX = 0, boostOffsetY = 0, boostOffsetZ = 0;
                int digitScale = 0x1000;
                int digitAge = 34 - popup->framesLeft_5_ - digitIndex * 3;
                if (digitAge < 0) {
                    digitAge = 0;
                    isDigitShown = false;
                } else if (digitAge < 5) {
                    int scaleBoost = gNumberPopupDigitScaleBoosts_020e7830[digitAge];
                    digitScale = scaleBoost + 0x1000;
                    boostOffsetX = (int)(((long long)scaleBoost * -0x4000 + 0x800) >> 12);
                    boostOffsetY = (int)(((long long)scaleBoost * -0x8000 + 0x800) >> 12);
                    boostOffsetZ = (int)(((long long)scaleBoost * 0x5000 + 0x800) >> 12);
                }
                if (isDigitShown) {
                    SetSPRSpritePosition_0203a46c(&popups->digitSprites_0_[kind].sprite_0_, boostOffsetX + (digitX << 12), boostOffsetY + ((screenY - 8) << 12), boostOffsetZ + (digitDepth << 12));
                    popups->digitSprites_0_[kind].alpha_82_ = alpha;
                    SetSPRSpriteScale_0203a47c((unsigned int*)&popups->digitSprites_0_[kind], digitScale, digitScale, 0x1000);
                    Draw::push();
                    ((SPRSprite*)(&popups->digitSprites_0_[kind]))->DrawTextureScaleTranslate(remainingNumber % 10, 1);
                    Draw::pop(1);
                }
                remainingNumber = remainingNumber / 10;
                screenX -= 8;
                digitX = screenX;
                digitDepth++;
                digitIndex--;
            }
            if (alpha > 0) {
                float frameScale = (float)popups->popups_550_[popupIndex].frameScale_a_ / 4096.0f;
                frameX -= (int)(16.0f * frameScale);
                int frameY = popupY - (int)(8.0f * frameScale) - 8;
                SetSPRSpritePosition_0203a46c(&popups->frameSprites_2a8_[kind].sprite_0_, frameX << 12, frameY << 12, 0);
                SetSPRSpriteScale_0203a47c((unsigned int*)&popups->frameSprites_2a8_[kind], popups->popups_550_[popupIndex].frameScale_a_, popups->popups_550_[popupIndex].frameScale_a_, 0x1000);
                popups->frameSprites_2a8_[kind].alpha_82_ = alpha;
                Draw::push();
                ((SPRSprite*)(&popups->frameSprites_2a8_[kind]))->DrawTextureScaleTranslate(0, 1);
                Draw::pop(1);
            }
        }
        popupIndex++;
        if (popupIndex >= 16) popupIndex = 0;
    }
}
