#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "Graphics/VRAMStaging.h"

struct Struct_0205ce28_2;
extern "C" void GetMessageWindowShakeOffset_0206b804(char* messageWindow, int* offsetX, int* offsetY);
extern "C" int func_0205ce28(struct Struct_0205ce28_2* arg0);
struct Struct_0202f6a4;
extern "C" void OpenWindowFrame_0202f6a4(struct Struct_0202f6a4* frame);
extern "C" void UpdateWindowFrame_0202f380(void* frame, int ticks);
struct Struct_02066a6c_2;
extern "C" void GetWindowFramePosition_02066cc0(struct Struct_02066a6c_2* frame, short* x, short* y);
struct Struct_02042b98_3;
extern "C" void SetWindowFramePosition_02042c24(struct Struct_02042b98_3* frame, int x, int y);
extern "C" void DrawWindowFrame_0202f404(void* frame, int isBorderDrawn, int arg2);
extern "C" bool func_02067a9c(void* arg0, void* arg1);
extern "C" void func_0206b6b8(unsigned char* arg0);
extern "C" int GetFontDefaultWidth_02042648(int font);
extern "C" bool IsControlCode_02044494(void* window, void* text);
extern "C" int GetFontKerning_020425e4(int previousGlyphIndex, int glyphIndex, int font);
extern "C" int GetMessageWindow_020421a0();
struct Struct_020416cc_2;
extern "C" int func_020416cc(struct Struct_020416cc_2* arg0);
extern "C" void func_020e2310(char* arg0, int arg1, int arg2, int arg3, int arg4, unsigned char arg5, unsigned char arg6);
struct Struct_02066a6c_4;
extern "C" void func_02066ce0(struct Struct_02066a6c_4* arg0, int arg1, int arg2, short arg3);
extern "C" void DrawMessageWindowChoiceList_02044530(char* window, int isTextWindowPass);

extern "C" void func_02044830(void*, int*, int*);

extern "C" void ColorEffect_ConfigureAlphaBlend(unsigned int* out, unsigned char a, unsigned char b, int c, int d);
extern "C" void* __clear(void* arg0, int arg1);
extern "C" void func_02066a6c(void* arg0, int arg1);
extern "C" void DrawCanvasFrame_020e2110(void* canvasWindow);
extern "C" void func_020675fc(void* arg0);
extern "C" void func_020654b8(void* arg0, int arg1, void* arg2, short arg3, short arg4, int arg5);
extern "C" void DrawGlyphToBuffer_02045864(int arg0, int arg1, void* arg2, void* arg3, int arg4, int arg5, int arg6, unsigned char arg7);
extern "C" void DrawGlyphQuad_020417b0(void* glyphSlot, unsigned short textColor, void* textBounds, int textAlpha);
extern "C" void func_0204459c(void* arg0, int arg1);
extern "C" void func_020653e4(int arg0, int arg1);

extern short data_020e7e54[];
extern short data_020e7e3c[];
extern int gMessageGlyphPaletteAddress_021077fc;

struct Struct_02066cf0 {
    char unknown_0_[4];
    signed char width_4_;
};

struct Struct_02066cf0_2 {
    char unknown_0_[0x17];
    unsigned char glyphIndex_17_;
    Struct_02066cf0* pGlyph_18_;
};

struct Struct_02066cf0_3 {
    char unknown_0_[0x34];
    int pTextWindow_34_;
    void* pCanvasWindow_38_;
    char unknown_3c_[4];
    unsigned int drawnCodeCount_40_;
    int unknown_44_;
    char unknown_48_[4];
    unsigned short* pGlyphCodes_4c_;
    char unknown_50_[4];
    int unknown_54_;
    int unknown_58_;
    char unknown_5c_[0x10];
    int glyphCodeCount_6c_;
    char unknown_70_[4];
    unsigned int firstShownCodeIndex_74_;
    unsigned int typingPosition_78_;
    char unknown_7c_[0xc];
    unsigned int unknown_88_;
    char unknown_8c_[0x998 - 0x8c];
    int isOpen_998_;
    char unknown_99c_[0x9b0 - 0x99c];
    int textAlpha_9b0_;
    char unknown_9b4_[4];
    Struct_02066cf0_2 glyphSlots_9b8_[80];
    char unknown_1278_[0x1848 - 0x1278];
    char textBounds_1848_[0x10];
    int textX_1858_;
    int textY_185c_;
    char unknown_1860_[4];
    int lineHeight_1864_;
    int scrollOffset_1868_;
    char unknown_186c_[0x187c - 0x186c];
    unsigned short textColor_187c_;
    char unknown_187e_[0x195b - 0x187e];
    unsigned char messageFlags_195b_;
    char unknown_195c_[0x19b1 - 0x195c];
    unsigned char isFrameVisible_19b1_;
    char unknown_19b2_[0x19b8 - 0x19b2];
    unsigned char unknown_19b8_;
    unsigned char unknown_19b9_;
    char unknown_19ba_[0x19c5 - 0x19ba];
    unsigned char isFastText_19c5_;
    char unknown_19c6_[0x19cb - 0x19c6];
    unsigned char unknown_19cb_;
    unsigned char unknown_19cc_;
    char unknown_19cd_;
    unsigned char unknown_19ce_;
    char unknown_19cf_[0x19dc - 0x19cf];
    unsigned char font_19dc_;
    char unknown_19dd_[3];
    char windowFrame_19e0_[0x1e28 - 0x19e0];
    void* pTextureArena_1e28_;
};

struct Struct_02066cf0_4 {
    char unknown_0_[0x195b];
    unsigned char messageFlags_195b_;
};

// USA: DrawMessageWindowContents_02066cf0
extern "C" ARM void DrawMessageWindowContents_02066cf0(Struct_02066cf0_3* window, int isTextWindowPass) {
    Struct_02066cf0_2* glyphSlot;
    int glyphX;
    int glyphY;
    unsigned int codeIndex;
    unsigned char glyphIndex;

    if (window->unknown_19cc_) return;

    int shakeX, shakeY;
    GetMessageWindowShakeOffset_0206b804((char*)window, &shakeX, &shakeY);

    if ((window->isOpen_998_ && window->isFrameVisible_19b1_) || window->unknown_19cb_) {
        if (window->unknown_19cb_) {
            if (func_0205ce28((Struct_0205ce28_2*)window->windowFrame_19e0_)) {
                OpenWindowFrame_0202f6a4((Struct_0202f6a4*)window->windowFrame_19e0_);
                UpdateWindowFrame_0202f380(window->windowFrame_19e0_, 1);
            }
        }

        if (window->isOpen_998_ && window->isFrameVisible_19b1_) {
            func_02066a6c(window, isTextWindowPass);
        }

        short x, y;
        GetWindowFramePosition_02066cc0((Struct_02066a6c_2*)window->windowFrame_19e0_, &x, &y);
        SetWindowFramePosition_02042c24((Struct_02042b98_3*)window->windowFrame_19e0_, (short)(x + shakeX), (short)(y + shakeY));

        if (isTextWindowPass == 0) {
            if (window->pCanvasWindow_38_) {
                DrawCanvasFrame_020e2110(window->pCanvasWindow_38_);
            } else {
                DrawWindowFrame_0202f404(window->windowFrame_19e0_, 1, 1);
            }
        }

        SetWindowFramePosition_02042c24((Struct_02042b98_3*)window->windowFrame_19e0_, x, y);
    }

    if (!window->isOpen_998_) return;
    func_020675fc(window);

    void* textBounds = 0;
    if (window->unknown_19b9_ == 1) {
        textBounds = window->textBounds_1848_;
    }

    if (!window->unknown_54_ || !window->unknown_58_) return;
    if (!window->glyphCodeCount_6c_) return;

    DrawMessageWindowChoiceList_02044530((char*)window, isTextWindowPass);

    int lineXs[16];
    int lineYs[16];
    int lineIndex = 0;
    __clear(lineXs, sizeof(lineXs));
    __clear(lineYs, sizeof(lineYs));

    int windowBlend = 0x1f;
    int textAlpha = 0x1f;
    if (window->messageFlags_195b_ & 4) {
        textAlpha = window->textAlpha_9b0_ >> 16;
        if (isTextWindowPass != 0) {
            textAlpha &= 0x1f;
            if (textAlpha != 0) {
                windowBlend = 0xf - (textAlpha >> 1);
            }
            ColorEffect_ConfigureAlphaBlend((unsigned int*)0x04000050, 8, 1, textAlpha, windowBlend);
        }
    }

    unsigned short code;
    if (window->isFastText_19c5_) {
        code = window->pGlyphCodes_4c_[window->typingPosition_78_];
        if (!func_02067a9c(window, &code)) return;
    }

    if (window->messageFlags_195b_ & 0x40) {
        func_0206b6b8((unsigned char*)window);
    }

    if (window->unknown_19b8_) {
        func_02044830(window, lineXs, lineYs);
        for (int i = 0; i < 0x10; i++) {
            lineYs[i] = window->textY_185c_;
        }
    } else {
        for (int i = 0; i < 0x10; i++) {
            lineXs[i] = window->textX_1858_ + 0xc;
            lineYs[i] = window->textY_185c_;
        }
    }

    unsigned char previousGlyphIndex;
    unsigned int typingPosition = window->typingPosition_78_;
    codeIndex = window->firstShownCodeIndex_74_;
    unsigned int minCodeIndex = window->unknown_88_;
    previousGlyphIndex = 0xff;
    if (codeIndex < minCodeIndex) codeIndex = minCodeIndex;

    unsigned char defaultWidth = GetFontDefaultWidth_02042648(window->font_19dc_);
    glyphY = lineYs[0] - window->scrollOffset_1868_;
    glyphX = lineXs[0];

    for (; codeIndex < typingPosition; codeIndex++) {
        code = window->pGlyphCodes_4c_[codeIndex];

        if (IsControlCode_02044494(window, &code)) {
            if (func_02067a9c(window, &code)) {
                break;
            }
            if (code == 0xff18) {
                int lineHeight = window->lineHeight_1864_;
                glyphX = lineXs[lineIndex + 1];
                lineIndex++;
                glyphY += lineHeight;
                previousGlyphIndex = 0xff;
            } else if (code == 0xff19) {
                glyphX += defaultWidth + 1;
                previousGlyphIndex = 0xff;
            }
            continue;
        }

        glyphSlot = &window->glyphSlots_9b8_[code];
        glyphIndex = glyphSlot->glyphIndex_17_;
        glyphX += GetFontKerning_020425e4(previousGlyphIndex, glyphIndex, window->font_19dc_);
        previousGlyphIndex = glyphIndex;

        if (isTextWindowPass != 0) {
            if (window->drawnCodeCount_40_ <= codeIndex) {
                func_020654b8(window, window->pTextWindow_34_, glyphSlot, (short)glyphX, (short)(glyphY + 2), 0xf);
            }
        } else if (window->unknown_19ce_) {
            if (window->unknown_44_ != window->typingPosition_78_) {
                void* stagingBuffer = AllocateVRAMStagingMemory(0x3000);
                if (stagingBuffer != 0) {
                    unsigned char i;
                    int vramOffset = (int)(((unsigned int)*(int*)((char*)window->pTextureArena_1e28_ + 0x50) << 16) >> 13);
                    unsigned char font = window->font_19dc_;
                    Struct_02066cf0* glyph = glyphSlot->pGlyph_18_;

                    if (glyph) {
                        unsigned char messageFlags = ((Struct_02066cf0_4*)GetMessageWindow_020421a0())->messageFlags_195b_;
                        if (messageFlags & 0x80) {
                            for (i = 0; i < 4; i++) {
                                DrawGlyphToBuffer_02045864(data_020e7e54[i] + (short)glyphX, data_020e7e3c[i] + (short)(glyphY - 0x74),
                                              glyph, stagingBuffer, 0x100, 0x60, 0xf, font);
                            }
                            DrawGlyphToBuffer_02045864((short)glyphX + 1, (short)(glyphY - 0x74) + 1, glyph, stagingBuffer, 0x100, 0x60, 0xf, font);
                        } else if (messageFlags & 2) {
                            short y = glyphY - 0x74;
                            short x = glyphX;
                            DrawGlyphToBuffer_02045864(x + 1, y + 1, glyph, stagingBuffer, 0x100, 0x60, 0xf, font);
                            DrawGlyphToBuffer_02045864(x, y, glyph, stagingBuffer, 0x100, 0x60, 0xf, font);
                        } else {
                            DrawGlyphToBuffer_02045864((short)glyphX, (short)(glyphY - 0x74), glyph, stagingBuffer, 0x100, 0x60, 0xf, font);
                        }
                    }

                    StageMemoryToVRAM(VRAMSubregion_TextureImage, stagingBuffer, vramOffset, 0x3000, true, false);
                    FreeVRAMStagingMemory(stagingBuffer);
                }
            }
        } else if (window->pCanvasWindow_38_) {
            int glyphBitmap = func_020416cc((Struct_020416cc_2*)glyphSlot);
            func_020e2310((char*)window->pCanvasWindow_38_, 0, glyphX, glyphY - 0x74, glyphBitmap, 0xf, window->font_19dc_);
        } else {
            func_02066ce0((Struct_02066a6c_4*)glyphSlot, glyphX, glyphY, 0);
            DrawGlyphQuad_020417b0(glyphSlot, window->textColor_187c_, textBounds, textAlpha);
        }

        if (glyphSlot->pGlyph_18_) {
            glyphX += glyphSlot->pGlyph_18_->width_4_ + 1;
        }
    }

    func_0204459c(window, isTextWindowPass);
    window->drawnCodeCount_40_ = typingPosition;

    if (!window->unknown_19ce_) return;
    void* textureArena = window->pTextureArena_1e28_;
    if (!textureArena) return;

    unsigned int textureAddress = *(int*)((char*)textureArena + 0x50) << 16;

    Draw::push();
    Draw::translate(0, 0x74000, 0x400000);
    Draw::scale(0x1000, 0x1000, 0x1000);

    Draw::push();
    Draw::translate(0, 0x80000, 0);
    Draw::scale(0x1000, 0xfffff000, 0x1000);

    Draw::push();
    Draw::diffuse(0x7fffffff);
    Draw::specular(0x4210);
    Draw::texture(0x6e500000u | (textureAddress >> 16));
    Draw::palette((unsigned int)gMessageGlyphPaletteAddress_021077fc >> 4);
    Draw::polygon(0x3e1f00c0);

    Draw::scale(0x100000, 0x80000, 0x1000);

    Draw::begin(1);
    Draw::colour(0x7fff);

    int textureHeight = 0x80;
    float topFraction = 0.0f;
    int textureTop = (int)(textureHeight * topFraction);
    float heightFraction = 1.0f - topFraction;
    textureTop = textureTop << 12;
    func_020653e4(0, textureTop);

    unsigned int upperLeftVertexXY = ((unsigned int)(unsigned short)(int)(4096.0f * heightFraction)) << 16;
    Draw::vertex(upperLeftVertexXY, 0);
    func_020653e4(0x100000, textureTop);

    unsigned int upperRightVertexXY = ((unsigned int)(unsigned short)(int)(4096.0f * heightFraction)) << 16;
    upperRightVertexXY |= 0x1000;
    Draw::vertex(upperRightVertexXY, 0);
    func_020653e4(0x100000, 0x80000);

    Draw::vertex(0x1000, 0);
    func_020653e4(0, 0x80000);

    Draw::vertex(0, 0);
    Draw::end();
    Draw::pop(1);
    Draw::pop(1);
    Draw::pop(1);
}
