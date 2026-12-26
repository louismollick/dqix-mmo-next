#pragma once

// Each group of three 10-bit stats occupies a separate word.
struct PackedStats {
    unsigned int unknown_0_0_ : 10;
    unsigned int unknown_1_2_ : 10;
    unsigned int unknown_2_4_ : 10;
    unsigned int : 2;
};

struct PackedStatBonuses {
    int unknown_0_0_ : 10;
    int unknown_1_2_ : 10;
    int unknown_2_4_ : 10;
    int : 2;
};

struct PackedWeaponStats {
    int attack_0_0_ : 10;
    int defense_1_2_ : 10;
    unsigned int mpAbsorption_2_4_ : 10;
    unsigned int : 2;
};

struct PackedEquipData {
    int unknown_0_;
    int unknown_4_;
    struct PackedWeaponStats attackDefenseAndMPAbsorption_8_;
    struct PackedStats chances_c_;
    struct PackedStatBonuses deftnessAgilityAndMagicalMight_10_;
    struct PackedStatBonuses magicalMendingMaxHPAndMaxMP_14_;
    struct PackedStatBonuses styleBonuses_18_;
    struct PackedStatBonuses styleBonuses_1c_;
};
