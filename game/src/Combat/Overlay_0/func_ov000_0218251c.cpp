#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "NitroSDK/Graphics.h"
#include "GameState/GameState.h"
#include "Graphics/SPRSprite.h"

struct Struct_02000c9c_8;
struct SPRSprite_0203a46c;

struct Struct_ov000_0218251c {
    unsigned char unknown_0_[0x82];
    short unknown_82_;
    unsigned char unknown_84_[0x88 - 0x84];
};

struct Struct_ov000_0218251c_2 {
    Struct_ov000_0218251c unknown_0_[13];
    unsigned char unknown_6e8_;
    unsigned char unknown_6e9_;
    short unknown_6ea_;
    short unknown_6ec_;
};

struct Struct_ov000_021836d0 {
    unsigned char unknown_0_[5];
};

extern "C" int func_0200fb08(Struct_02000c9c_8* arg0);
extern "C" void SetSPRSpritePosition_0203a46c(SPRSprite_0203a46c* sprite, int x, int y, int z);

extern const Struct_ov000_021836d0 gSpritePositionBaseIndicesByLanguage_ov000_021836d0;
extern const signed char data_ov000_021836d5[][2];
extern const signed char data_ov000_021836d6[][2];

static inline void inline_ov000_0218251c(Struct_ov000_0218251c* arg0) {
    Draw::push();
    ((SPRSprite*)(arg0))->DrawTextureScaleTranslate(0, 1);
    Draw::pop(1);
}

// USA: func_ov000_0218251c
extern "C" ARM void func_ov000_0218251c(Struct_ov000_0218251c_2* arg0) {
    int var23 = arg0->unknown_6e8_;
    int var24 = arg0->unknown_6e9_;
    if (var23 <= 0) {
        return;
    }
    int var25 = func_0200fb08((Struct_02000c9c_8*)GameState::GetInstance()) - 1;
    Struct_ov000_021836d0 var26 = gSpritePositionBaseIndicesByLanguage_ov000_021836d0;
    int var27 = 30 - arg0->unknown_6ea_;

    if (var23 > 1 || var27 >= 0) {
        int var28 = 0;
        int var29 = 15;
        if (var27 < 6) {
            float var30 = (6 - var27) / 6.0f;
            var28 = (int)(-64.0f * (var30 * var30));
        }
        int var31 = var28;
        if (var23 >= 2) {
            var28 = 0;
            var31 /= 4;
        }
        int var32 = arg0->unknown_6ec_;
        if (var32 > 0 && var32 < 5) {
            float var33 = (5 - var32) / 5.0f;
            int var34 = (int)(64.0f * (var33 * var33));
            var28 -= var34;
            var31 -= var34;
        }

        SetSPRSpritePosition_0203a46c((SPRSprite_0203a46c*)&arg0->unknown_0_[3], (var28 + 2) << 12, 0x1f000, var29-- << 12);
        arg0->unknown_0_[3].unknown_82_ = 0x1f;
        inline_ov000_0218251c(&arg0->unknown_0_[3]);

        int var35 = var23 - 1;

        SetSPRSpritePosition_0203a46c((SPRSprite_0203a46c*)&arg0->unknown_0_[var35], (var31 + 11) << 12, 0x8000, var29-- << 12);
        arg0->unknown_0_[var35].unknown_82_ = 0x1f;
        inline_ov000_0218251c(&arg0->unknown_0_[var35]);

        if (var23 >= 2 && var27 < 6) {
            SetSPRSpritePosition_0203a46c((SPRSprite_0203a46c*)&arg0->unknown_0_[var24 - 1], (var28 + 11) << 12, 0x8000, var29-- << 12);
            arg0->unknown_0_[var24 - 1].unknown_82_ = (6 - var27) * 31 / 6;
            if (arg0->unknown_0_[var24 - 1].unknown_82_ > 0x1f) {
                arg0->unknown_0_[var24 - 1].unknown_82_ = 0x1f;
            }
            inline_ov000_0218251c(&arg0->unknown_0_[var24 - 1]);
        }

        int var36 = var27 - 2;
        int var37 = 9;
        if ((var23 == 3 && var27 >= 6) || var24 == 3) {
            var37 = 10;
        }
        int var38 = 0;
        if (var36 > 0 && var36 < 6) {
            if (var36 <= 3) {
                var38 = -var36;
            } else {
                var38 = var36 - 6;
            }
        }
        SetSPRSpritePosition_0203a46c((SPRSprite_0203a46c*)&arg0->unknown_0_[var37], (var28 + 28) << 12, (var38 + 20) << 12, var29 << 12);
        arg0->unknown_0_[var37].unknown_82_ = 0x1f;
        inline_ov000_0218251c(&arg0->unknown_0_[var37]);

        if (var25 == 4) {
            int var39 = 0x1b;
            int var40 = 11;
            if (var37 == 10) {
                var39 = 0x1c;
                var40 = 12;
            }
            SetSPRSpritePosition_0203a46c((SPRSprite_0203a46c*)&arg0->unknown_0_[var40], (var28 + data_ov000_021836d5[var39][0]) << 12,
                          (var38 + data_ov000_021836d6[var39][0]) << 12, (var29 - 1) << 12);
            arg0->unknown_0_[var40].unknown_82_ = 0x1f;
            inline_ov000_0218251c(&arg0->unknown_0_[var40]);
        }
    }

    int var41 = var27 - 5;
    if (var23 > 1 || var41 > 0) {
        int var42 = 0;
        if (var41 < 6) {
            float var43 = (6 - var41) / 6.0f;
            var42 = (int)(-64.0f * (var43 * var43));
        }
        int var44 = arg0->unknown_6ec_;
        if (var44 > 0 && var44 < 5) {
            float var45 = (5 - var44) / 5.0f;
            var42 -= (int)(64.0f * (var45 * var45));
        }

        SetSPRSpritePosition_0203a46c((SPRSprite_0203a46c*)&arg0->unknown_0_[8], (var42 + 3) << 12, 0x21000, 0x1000);
        arg0->unknown_0_[8].unknown_82_ = 0x1f;
        inline_ov000_0218251c(&arg0->unknown_0_[8]);

        int var46 = var26.unknown_0_[var25];
        unsigned char var47 = var46 + 4;
        SetSPRSpritePosition_0203a46c((SPRSprite_0203a46c*)&arg0->unknown_0_[4], (var42 + data_ov000_021836d5[var47][0]) << 12,
                      data_ov000_021836d6[var47][0] << 12, 0);
        arg0->unknown_0_[4].unknown_82_ = 0x1f;
        inline_ov000_0218251c(&arg0->unknown_0_[4]);

        int var48 = var23 + 4;
        int var49 = var46 + 5;
        if (var23 == 3) {
            var49++;
        }
        SetSPRSpritePosition_0203a46c((SPRSprite_0203a46c*)&arg0->unknown_0_[var48], (var42 + data_ov000_021836d5[var49][0]) << 12,
                      data_ov000_021836d6[var49][0] << 12, -0x1000);
        arg0->unknown_0_[var48].unknown_82_ = 0x1f;
        inline_ov000_0218251c(&arg0->unknown_0_[var48]);
    }
}
