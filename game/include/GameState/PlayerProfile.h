#pragma once

struct PlayerProfile
{
    unsigned int birthYear_0_0_ : 12;
    unsigned int birthMonth_1_4_ : 4;
    unsigned int birthDay_2_0_ : 5;
    unsigned int speechStyle_2_5_ : 4;
    unsigned int gender_3_1_ : 1;
    unsigned int isProfileSet_3_2_ : 1;
    unsigned int isSpeechStyleSet_3_3_ : 1;
    unsigned int isBirthDateSet_3_4_ : 1;
    unsigned int isTitleSet_3_5_ : 1;
    unsigned int isVocationTitle_3_6_ : 1;
    unsigned int isAgeShown_3_7_ : 1;
    unsigned int age_4_0_ : 9;
    int locationId_5_1_ : 10;
    int titleId_6_3_ : 11;
    int hasSeenIntroduction_7_6_ : 1;
    unsigned int unknown_7_7_ : 1;
    char messageText_8_[0x74];
};
