#include <globaldefs.h>
#include "GameState/PlayerProfile.h"
#include "Resource/Script.h"



struct MessageWindow_020465c0;
struct Struct_02046574_2;

struct Struct_021098e8_2 {
    unsigned char textFlags_0_;
    void* pText_4_;
    PlayerProfile* pProfile_8_;
};

extern Struct_021098e8_2 data_021098e8;
extern Script::OpcodeLookupEntry gGreetingMessageScriptOpcodes_020f1504[];

extern "C" void* func_0202ae18(void);
extern "C" int IsNotLocalWirelessGuest_0202c508(void* wireless);
extern "C" void ClearMessageParams_02046380(MessageWindow_020465c0* window);
extern "C" void* memset(void* arg0, int arg1, unsigned int arg2);
extern "C" void GetCurrentDate_020cf0fc(int date);
extern "C" MessageWindow_020465c0* GetMessageWindow_020421a0(void);
extern "C" void SetMessageNumber_020465c0(MessageWindow_020465c0* window, int index, int number);
extern "C" int CalculateAge_02098f20(int birthYear, int birthMonth, int birthDay);
extern "C" void SetMessageString_02046574(Struct_02046574_2* window, int index, char* text);

// USA: BuildProfileText_02099304
extern "C" ARM int BuildProfileText_02099304(PlayerProfile* profile, char* profileName, const void* profileScript, unsigned int profileScriptSize, void* profileText, int bufferSize, unsigned char profileTextFlags, char* locationText, char* titleText) {
    void* wireless = func_0202ae18();
    int today[4];
    Script script;

    if (profile == 0 || profileName == 0) {
        return 0;
    }
    if (bufferSize < 0x190) {
        return 0;
    }
    memset(profileText, 0, bufferSize);
    data_021098e8.pProfile_8_ = profile;
    data_021098e8.pText_4_ = profileText;
    data_021098e8.textFlags_0_ = 0;
    if (profileTextFlags == 0) {
        data_021098e8.textFlags_0_ |= 0x10;
    } else {
        if (profileTextFlags & 2) {
            if (IsNotLocalWirelessGuest_0202c508(wireless)) {
                GetCurrentDate_020cf0fc((int)today);
                if (today[1] == profile->birthMonth_1_4_ && today[2] == profile->birthDay_2_0_) {
                    data_021098e8.textFlags_0_ |= 1;
                }
                if (today[1] == 1 && today[2] == 1) {
                    data_021098e8.textFlags_0_ |= 2;
                } else if (today[1] == 0xc && today[2] == 0x19) {
                    data_021098e8.textFlags_0_ |= 8;
                } else if (today[1] == 2 && today[2] == 0xe) {
                    data_021098e8.textFlags_0_ |= 4;
                }
            }
        }
        if ((profileTextFlags & 1) && profile->messageText_8_[0] != 0) {
            data_021098e8.textFlags_0_ |= 0x20;
        }
    }

    MessageWindow_020465c0* messageWindow = GetMessageWindow_020421a0();
    ClearMessageParams_02046380(messageWindow);
    unsigned int birthDay = profile->birthDay_2_0_;
    SetMessageNumber_020465c0(messageWindow, 1, profile->birthMonth_1_4_);
    SetMessageNumber_020465c0(messageWindow, 2, birthDay);
    if (profile->isAgeShown_3_7_) {
        int age;
        if (profile->age_4_0_ >= 0x100) {
            age = 0;
        } else {
            age = CalculateAge_02098f20(profile->birthYear_0_0_, profile->birthMonth_1_4_, profile->birthDay_2_0_);
            if (age < 0) {
                age = 0;
            }
        }
        SetMessageNumber_020465c0(messageWindow, 0, age);
    }
    SetMessageString_02046574((Struct_02046574_2*)messageWindow, 0, profileName);
    SetMessageString_02046574((Struct_02046574_2*)messageWindow, 1, locationText);
    SetMessageString_02046574((Struct_02046574_2*)messageWindow, 2, titleText);

    script.Initialize();
    script.SetOpcodeLookup(gGreetingMessageScriptOpcodes_020f1504);
    script.Load(profileScript, profileScriptSize);
    script.Execute();
    return 1;
}
