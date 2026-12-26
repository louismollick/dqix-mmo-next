#include <globaldefs.h>
#include "std_library_functions.h"
#include "Input/Input.h"

struct Struct_02029988_3 {
    int entryType_0_;
    char text_4_[0x30];
    Struct_02029988_3* pNext_34_;
    int unknown_38_;
    char unknown_3c_[4];
    int value_40_;
    char unknown_44_[8];
    unsigned short flags_4c_;
};

struct Struct_02029988_2 {
    int entryType_0_;
    char title_4_[0x40];
    Struct_02029988_3* unknown_44_;
    char unknown_48_[8];
    short x_50_;
    short y_52_;
    short width_54_;
    short height_56_;
    short transitionHeight_58_;
    unsigned short entryCount_5a_;
    short firstSelectableIndex_5c_;
    short lastSelectableIndex_5e_;
    short cursorIndex_60_;
    unsigned short visibleRowCount_62_;
    unsigned short firstVisibleIndex_64_;
    unsigned short lastVisibleIndex_66_;
    char unknown_68_[4];
    unsigned char state_6c_;
    unsigned char flags_6d_;
    unsigned char isConfirmed_6e_;
    unsigned char unknown_6f_;
    unsigned char unknown_70_;
    unsigned char isTouching_71_;
    unsigned char isTouchEnabled_72_;
    unsigned char isTouchingList_73_;
    unsigned char isTouchingScrollBar_74_;
};

struct Struct_020ef74c_2 {
    int unknown_0_;
    int lineHeight_4_;
    int charWidth_8_;
    int mode_c_;
};


struct Struct_020fe9a4 {
    void* unknown_0_;
    int textColorIndex_4_;
};

struct Struct_02029634;
struct Struct_02029634_3;
struct Struct_02029988;

extern "C" void func_02029634(Struct_02029988_2* arg0, int arg1);
extern "C" Struct_02029988_3* GetTextMenuEntry_0202a9ac(Struct_02029634*, int);
extern "C" void func_0202a91c(Struct_02029634_3*);
extern "C" void OpenTextMenu_0202a8cc(char*, int);
extern "C" void func_0202ad98(int arg0, int arg1, int arg2, const char* arg3, ...);
extern "C" void func_020290e8(int arg0, int arg1, const char* arg2, ...);
extern "C" void func_0202a678(Struct_02029988*, int);
extern "C" void func_0202a6c4(Struct_02029988_2* arg0);
extern "C" void* __clear(void*, int);
extern "C" int func_02029384(int, int, int, int);
extern "C" void func_020292ec(int arg0, int arg1, int arg2, int arg3, int arg4, unsigned attributes);

extern Struct_020ef74c_2 data_020ef74c;
extern Struct_020fe9a4 gScreenBitmap_020fe9a4;
extern const char gStringFormat_020ef75c[];
extern const char data_020ef75f[];
extern const char data_020ef763[];
extern const char gCheckedMenuItemPrefix_020ef767[];
extern const char gUncheckedMenuItemPrefix_020ef76b[];
extern const char gHexFormat_020ef76f[];
extern const char gCharacterFormat_020ef772[];
extern const char gDecimalFormat_020ef775[];
extern const char gBracketedHexFormat_020ef778[];
extern const char gBracketedCharacterFormat_020ef77d[];
extern const char gBracketedDecimalFormat_020ef782[];

static inline Struct_02029988_3* inline_02029988(Struct_02029988_2* arg0, int arg1) {
    return GetTextMenuEntry_0202a9ac((Struct_02029634*)arg0, arg1);
}

// USA: UpdateTextMenu_02029988
extern "C" ARM void UpdateTextMenu_02029988(Struct_02029988_2* menu, int ticks) {
    int scrollBarHeight;
    float pixelsPerEntry;
    int scrollBarX;
    Struct_02029988_2* selectedEntry;
    int scrollBarY;

    func_02029634(menu, ticks);
    if (menu->flags_6d_ & 8) return;
    scrollBarHeight = 0;
    scrollBarX = 0;
    scrollBarY = 0;

    if (menu->state_6c_ == 0) {
        selectedEntry = (Struct_02029988_2*)inline_02029988(menu, menu->cursorIndex_60_);
        int i;
        int textLength;
        Struct_02029988_3* entry;
        int firstSelectableIndex = menu->firstSelectableIndex_5c_;
        int selectableSpan = menu->lastSelectableIndex_5e_ - firstSelectableIndex;
        int visibleSpan = menu->visibleRowCount_62_ - (menu->entryCount_5a_ - (menu->lastSelectableIndex_5e_ - firstSelectableIndex));
        pixelsPerEntry = (float)menu->height_56_ / (float)selectableSpan;
        scrollBarHeight = pixelsPerEntry * visibleSpan;
        scrollBarX = menu->x_50_ + menu->width_54_ - 9;
        scrollBarY = menu->y_52_ + pixelsPerEntry * (menu->firstVisibleIndex_64_ - firstSelectableIndex);

        if (menu->isTouchEnabled_72_) {
            if (g_touchInput.pressed_) {
                int touchX, touchY;
                menu->isTouching_71_ = 1;
                g_touchInput.GetTouchPoint(&touchX, &touchY);
                if (menu->x_50_ < touchX && touchX < menu->x_50_ + menu->width_54_ - 12 &&
                    menu->y_52_ < touchY && touchY < menu->y_52_ + menu->height_56_) {
                    menu->isTouchingList_73_ = 1;
                } else if (menu->x_50_ + menu->width_54_ - 12 < touchX && touchX < menu->x_50_ + menu->width_54_ + 4 &&
                           menu->y_52_ < touchY && touchY < menu->y_52_ + menu->height_56_) {
                    menu->isTouchingScrollBar_74_ = 1;
                }
            } else if (menu->isTouching_71_ && menu->isTouchingList_73_ && g_touchInput.isRepeatValid_ && g_touchInput.currentReading_.isHeld) {
                int touchX, touchY;
                g_touchInput.GetTouchPoint(&touchX, &touchY);
                if (menu->x_50_ < touchX && touchX < menu->x_50_ + menu->width_54_ - 12 &&
                    menu->y_52_ < touchY && touchY < menu->y_52_ + menu->height_56_) {
                    int touchedRow = (touchY - menu->y_52_) / data_020ef74c.lineHeight_4_ - 1;
                    if (firstSelectableIndex <= touchedRow && touchedRow <= firstSelectableIndex + visibleSpan) {
                        int touchedIndex = menu->firstVisibleIndex_64_ + (touchedRow - firstSelectableIndex);
                        if (menu->firstSelectableIndex_5c_ <= touchedIndex && touchedIndex <= menu->lastSelectableIndex_5e_) {
                            menu->cursorIndex_60_ = touchedIndex;
                        }
                    }
                }
            } else if (menu->isTouching_71_ && menu->isTouchingScrollBar_74_ && g_touchInput.isRepeatValid_ && g_touchInput.currentReading_.isHeld) {
                int touchX, touchY;
                g_touchInput.GetTouchPoint(&touchX, &touchY);
                scrollBarY = touchY - scrollBarHeight / 2;
                if (scrollBarY < menu->y_52_) {
                    scrollBarY = menu->y_52_;
                } else if (menu->y_52_ + menu->width_54_ < scrollBarY + scrollBarHeight) {
                    scrollBarY = menu->y_52_ + menu->height_56_ - scrollBarHeight;
                }
                menu->firstVisibleIndex_64_ = firstSelectableIndex + (scrollBarY - menu->y_52_) / pixelsPerEntry;
                menu->lastVisibleIndex_66_ = menu->firstVisibleIndex_64_ + visibleSpan;
                if (menu->cursorIndex_60_ < menu->firstVisibleIndex_64_) menu->cursorIndex_60_ = menu->firstVisibleIndex_64_;
                if (menu->lastVisibleIndex_66_ < menu->cursorIndex_60_) menu->cursorIndex_60_ = menu->lastVisibleIndex_66_;
            } else if (menu->isTouching_71_ && g_touchInput.released_) {
                int releaseX = g_touchInput.prevX_;
                int releaseY = g_touchInput.prevY_;
                if (menu->isTouchingList_73_ &&
                    menu->x_50_ < releaseX && releaseX < menu->x_50_ + menu->width_54_ - 12 &&
                    menu->y_52_ < releaseY && releaseY < menu->y_52_ + menu->height_56_) {
                    int releasedRow = (releaseY - menu->y_52_) / data_020ef74c.lineHeight_4_ - 1;
                    if (firstSelectableIndex <= releasedRow && releasedRow <= firstSelectableIndex + visibleSpan) {
                        int releasedIndex = menu->firstVisibleIndex_64_ + (releasedRow - firstSelectableIndex);
                        if (menu->firstSelectableIndex_5c_ <= releasedIndex && releasedIndex <= menu->lastSelectableIndex_5e_) {
                            menu->cursorIndex_60_ = releasedIndex;
                            if (menu->cursorIndex_60_ < 0 || selectedEntry->entryType_0_ != 1) {
                                if (menu->flags_6d_ & 2) return;
                                func_0202a91c((Struct_02029634_3*)menu);
                                menu->isConfirmed_6e_ = 1;
                                return;
                            }
                            if (selectedEntry->entryType_0_ != 1) return;
                            OpenTextMenu_0202a8cc((char*)selectedEntry, 1);
                            menu->state_6c_ = 4;
                            return;
                        }
                    }
                }
                menu->isTouching_71_ = 0;
                menu->isTouchingList_73_ = 0;
                menu->isTouchingScrollBar_74_ = 0;
            }
        }

        if (menu->lastVisibleIndex_66_ < menu->cursorIndex_60_) {
            menu->firstVisibleIndex_64_ = menu->cursorIndex_60_ - visibleSpan;
            menu->lastVisibleIndex_66_ = menu->cursorIndex_60_;
        } else if (menu->cursorIndex_60_ < menu->firstVisibleIndex_64_) {
            menu->firstVisibleIndex_64_ = menu->cursorIndex_60_;
            menu->lastVisibleIndex_66_ = menu->cursorIndex_60_ + visibleSpan;
        }

        if (data_020ef74c.mode_c_ == 0) {
            func_0202ad98(menu->x_50_ / 8 + 1, menu->y_52_ / 8 + 1, 7, menu->title_4_);
        } else if (data_020ef74c.mode_c_ >= 3 && data_020ef74c.mode_c_ <= 6) {
            gScreenBitmap_020fe9a4.textColorIndex_4_ = 0;
            func_020290e8(menu->x_50_ + data_020ef74c.charWidth_8_, menu->y_52_ + data_020ef74c.lineHeight_4_, menu->title_4_);
        }

        {
            char lineText[0x80];
            entry = inline_02029988(menu, 0);
            for (i = 0; i < firstSelectableIndex; i++) {
                if (entry == NULL) break;
                sprintf(lineText, gStringFormat_020ef75c, entry->text_4_);
                gScreenBitmap_020fe9a4.textColorIndex_4_ = 0;
                if (entry->unknown_38_) gScreenBitmap_020fe9a4.textColorIndex_4_ = 1;
                if (data_020ef74c.mode_c_ == 0) {
                    func_0202ad98(menu->x_50_ / 8 + 1, menu->y_52_ / 8 + 2 + i, 7, lineText);
                } else if (data_020ef74c.mode_c_ >= 3 && data_020ef74c.mode_c_ <= 6) {
                    int textX = menu->x_50_ + data_020ef74c.charWidth_8_;
                    int lineOffsetY = data_020ef74c.lineHeight_4_ * (i + 2);
                    func_020290e8(textX, lineOffsetY + menu->y_52_, lineText);
                }
                entry = entry->pNext_34_;
            }
        }

        {
            char lineText[0x80];
            entry = inline_02029988(menu, menu->lastSelectableIndex_5e_ + 1);
            for (i = menu->lastSelectableIndex_5e_ + 1; i < menu->entryCount_5a_; i++) {
                if (entry == NULL) break;
                sprintf(lineText, gStringFormat_020ef75c, entry->text_4_);
                gScreenBitmap_020fe9a4.textColorIndex_4_ = 0;
                if (entry->unknown_38_) gScreenBitmap_020fe9a4.textColorIndex_4_ = 1;
                if (data_020ef74c.mode_c_ == 0) {
                    func_0202ad98(menu->x_50_ / 8 + 1, menu->y_52_ / 8 + 2 + i, 7, lineText);
                } else if (data_020ef74c.mode_c_ >= 3 && data_020ef74c.mode_c_ <= 6) {
                    int textX = menu->x_50_ + data_020ef74c.charWidth_8_;
                    int lineOffsetY = data_020ef74c.lineHeight_4_ * (i + 2);
                    func_020290e8(textX, lineOffsetY + menu->y_52_, lineText);
                }
                entry = entry->pNext_34_;
            }
        }

        {
            char lineText[0x80];
            char valueText[0x10];
            entry = inline_02029988(menu, menu->firstVisibleIndex_64_);
            for (i = menu->firstVisibleIndex_64_; i <= menu->lastVisibleIndex_66_; i++) {
                if (entry == NULL) break;
                gScreenBitmap_020fe9a4.textColorIndex_4_ = 0;
                textLength = 0;
                if (entry->unknown_38_) gScreenBitmap_020fe9a4.textColorIndex_4_ = 1;
                if (menu->firstSelectableIndex_5c_ <= i && i <= menu->lastSelectableIndex_5e_) {
                    if (menu->cursorIndex_60_ == i) {
                        sprintf(lineText, data_020ef75f);
                    } else {
                        sprintf(lineText, data_020ef763);
                    }
                    enum { Enum_02029988_3 = 3 };
                    textLength += Enum_02029988_3;
                }
                {
                    int valuePlacement;
                    if (entry->entryType_0_ == 2) {
                        if (menu->cursorIndex_60_ == i && entry->unknown_38_ == 0 &&
                            g_keyManager.TestKeysPressed(0x30)) {
                            entry->value_40_ = entry->value_40_ == 0;
                        }
                        if (entry->value_40_) {
                            sprintf(lineText + textLength, gCheckedMenuItemPrefix_020ef767);
                        } else {
                            sprintf(lineText + textLength, gUncheckedMenuItemPrefix_020ef76b);
                        }
                        textLength += 3;
                    }
                    __clear(valueText, sizeof(valueText));
                    valuePlacement = 0;
                    if (entry->entryType_0_ == 3) {
                        entry->flags_4c_ &= ~2;
                        entry->flags_4c_ &= ~0xc;
                        if (menu->cursorIndex_60_ == i && entry->unknown_38_ == 0) {
                            int isValueChanged = 0;
                            int savedFirstVisibleIndex;
                            int savedLastVisibleIndex;
                            int previousValue = entry->value_40_;
                            int step = 1;
                            if (g_keyManager.TestKeysHeld(8)) step = 100;
                            if (g_keyManager.TestKeyRepeat(0x10)) {
                                func_0202a678((Struct_02029988*)entry, step);
                                isValueChanged = 1;
                            }
                            if (g_keyManager.TestKeyRepeat(0x20)) {
                                func_0202a678((Struct_02029988*)entry, -step);
                                isValueChanged = 1;
                            }
                            if (g_keyManager.TestKeyRepeat(0x100)) {
                                func_0202a678((Struct_02029988*)entry, step * 10);
                                isValueChanged = 1;
                            }
                            if (g_keyManager.TestKeyRepeat(0x200)) {
                                func_0202a678((Struct_02029988*)entry, step * -10);
                                isValueChanged = 1;
                            }
                            if (isValueChanged) {
                                savedFirstVisibleIndex = menu->firstVisibleIndex_64_;
                                savedLastVisibleIndex = menu->lastVisibleIndex_66_;
                                func_0202a6c4(menu);
                                menu->firstVisibleIndex_64_ = savedFirstVisibleIndex;
                                menu->lastVisibleIndex_66_ = savedLastVisibleIndex;
                                entry->flags_4c_ |= 2;
                                if (previousValue < entry->value_40_) entry->flags_4c_ |= 4;
                                if (previousValue > entry->value_40_) entry->flags_4c_ |= 8;
                            }
                        }
                        if (!(entry->flags_4c_ & 0x40)) {
                            if (entry->flags_4c_ & 0x20) {
                                if (entry->flags_4c_ & 1) {
                                    sprintf(valueText, gHexFormat_020ef76f, entry->value_40_);
                                } else if (entry->flags_4c_ & 0x80) {
                                    sprintf(valueText, gCharacterFormat_020ef772, entry->value_40_ + 0x40);
                                } else {
                                    sprintf(valueText, gDecimalFormat_020ef775, entry->value_40_);
                                }
                            } else {
                                if (entry->flags_4c_ & 1) {
                                    sprintf(valueText, gBracketedHexFormat_020ef778, entry->value_40_);
                                } else if (entry->flags_4c_ & 0x80) {
                                    sprintf(valueText, gBracketedCharacterFormat_020ef77d, entry->value_40_ + 0x40);
                                } else {
                                    sprintf(valueText, gBracketedDecimalFormat_020ef782, entry->value_40_);
                                }
                            }
                            valuePlacement = 1;
                            if (entry->flags_4c_ & 0x10) valuePlacement = 2;
                        }
                    }
                    if (valuePlacement == 1) {
                        sprintf(lineText + textLength, gStringFormat_020ef75c, valueText);
                        textLength += strlen(valueText);
                    }
                    sprintf(lineText + textLength, gStringFormat_020ef75c, entry->text_4_);
                    textLength += strlen(entry->text_4_);
                    if (valuePlacement == 2) {
                        sprintf(lineText + textLength, gStringFormat_020ef75c, valueText);
                        textLength += strlen(valueText);
                    }
                    if (data_020ef74c.mode_c_ == 0) {
                        func_0202ad98(menu->x_50_ / 8 + 1, menu->y_52_ / 8 + 2 + (firstSelectableIndex + (i - menu->firstVisibleIndex_64_)), 7, lineText);
                    } else if (data_020ef74c.mode_c_ >= 3 && data_020ef74c.mode_c_ <= 6) {
                        int textX = menu->x_50_ + data_020ef74c.charWidth_8_;
                        int lineOffsetY = data_020ef74c.lineHeight_4_ * (firstSelectableIndex + (i - menu->firstVisibleIndex_64_) + 2);
                        func_020290e8(textX, lineOffsetY + menu->y_52_, lineText);
                    }
                }
                entry = entry->pNext_34_;
            }
        }
    }

    if (menu->state_6c_ == 4) {
        selectedEntry = (Struct_02029988_2*)inline_02029988(menu, menu->cursorIndex_60_);
        if (selectedEntry != NULL && selectedEntry->entryType_0_ == 1) {
            UpdateTextMenu_02029988(selectedEntry, ticks);
            if (selectedEntry->state_6c_ == 1 ? 1 : 0) {
                OpenTextMenu_0202a8cc((char*)menu, 0);
            }
        }
    }

    switch (menu->state_6c_) {
    case 0:
        if (func_02029384(menu->x_50_, menu->y_52_, menu->width_54_, menu->height_56_)) {
            if (menu->lastVisibleIndex_66_ - menu->firstVisibleIndex_64_ + 1 < menu->entryCount_5a_) {
                func_020292ec(menu->x_50_ + menu->width_54_ - 9, menu->y_52_ + 1, 8, menu->height_56_ - 2, 0x7fff, 0xd0);
                if (scrollBarHeight < 0 || scrollBarHeight >= 0x100) {
                    scrollBarY = menu->y_52_ + 1;
                    scrollBarHeight = menu->height_56_ - 2;
                }
                func_020292ec(scrollBarX, scrollBarY, 8, scrollBarHeight, 0x7fff, 0x1f00d0);
            }
        }
        break;
    case 1:
        break;
    case 2:
        menu->transitionHeight_58_ = menu->height_56_;
        menu->state_6c_ = 0;
        func_02029384(menu->x_50_, menu->y_52_, menu->width_54_, menu->transitionHeight_58_);
        break;
    case 3:
        menu->transitionHeight_58_ = 0;
        menu->state_6c_ = 1;
        func_02029384(menu->x_50_, menu->y_52_, menu->width_54_, menu->transitionHeight_58_);
        break;
    }
}
