#pragma once

// The action chooser, monster loader and playback script read the same table.
struct BattleActionData {
    char unknown_0_[4];
    unsigned int id_4_0_ : 12;
    unsigned int : 20;
    char unknown_8_[8];
    unsigned int unknown_10_;
    char unknown_14_[4];
    unsigned int : 5;
    unsigned int effectType_18_5_ : 7;
    unsigned int : 20;
    char unknown_1c_[0x14];
    short transformMonsterId_30_;
};
