#include "Graphics/Draw.h"
#include <globaldefs.h>

extern "C" int GetMessageWindow_020421a0();
extern "C" void func_02045f3c(void*, void*, int, int, int, int, int, int, int, int);
#define DRAW_DIGIT(ctx, rec, x, y, color) func_02045f3c(ctx, rec, x, y, color, 8, 0, 0, 0, 0x11)
#define DIGIT_BASE 0x3e0c
#define DIGIT_STEP 5

// USA: DrawEquipMenuTwoDigitNumber_ov005_02155258
extern "C" ARM void DrawEquipMenuTwoDigitNumber_ov005_02155258(void* equipMenuUI, int number,
    short x, short y
    , unsigned short color) {
    int messageWindow = GetMessageWindow_020421a0();
    Draw::push();
    Draw::begin(1);
    Draw::translate(0, 0, 0xffc01000);
    int tens = number / 10;
    int ones = number % 10;
    short digitX = x;
    if (tens != 0) {
        if (ones == 1) digitX++;
        if (tens == 1) digitX++;
        DRAW_DIGIT((void*)messageWindow, (char*)equipMenuUI + DIGIT_BASE + tens * 6, digitX, y, color);
    }
    digitX = x + DIGIT_STEP;
    if (ones == 1) digitX++;
    DRAW_DIGIT((void*)messageWindow, (char*)equipMenuUI + DIGIT_BASE + ones * 6, digitX, y, color);
    Draw::end();
    Draw::pop(1);
}
