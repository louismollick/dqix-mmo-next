#include <globaldefs.h>
#include "GameState/Field3b0.h"
#include "GameState/GameState.h"
#include "Combat/CombatantRecovery.h"
#include "NitroSDK/Graphics3D/Graphics3D.h"
#include "NitroSDK/Graphics3D/RenderConfig.h"
#include "NitroSDK/Graphics.h"
#include "Resource/Brightness.h"



struct PartyMember_0205faf4_11;

struct Struct_ov017_0218eafc {
    unsigned char unknown1_0_[0x36c8];
    Model3D* pCoffinModel_36c8_;
};

extern "C" void* GetEffectManager_02057924(void);
extern "C" void DrawAttachedEffects_02057ab8(void* effectManager, int objectIndex);
extern "C" int func_ov017_021922ac(void* arg0, unsigned int arg1);
extern "C" int IsFadeInOnMove_02039d68(unsigned char* object);
extern "C" int func_02053cdc(int* arg0);
extern "C" int func_02053cd4(unsigned char* arg0);
extern "C" int DrawGameObject_02032fdc(void* gameObject, int isClippingApplied, Vector3i* drawnPosition);
extern "C" int IsNPCCompanion_02061bd8(PartyMember_0205faf4_11* partyMember);
extern "C" unsigned char GetBoneIndexForSlot_02053eb4(void* object, int slot);
extern "C" void func_02031234(int arg0);
extern "C" Object3D* GetHaloObject_ov017_021bdbcc(void* gameResources);
extern "C" Object3D* GetWingsObject_ov017_021bdbc0(unsigned char* gameResources);
extern "C" void DrawPartyMemberShadow_ov017_0218dba0(int memberIndex);

extern "C" void BeginHero(Nitro3DRenderContext* body, Model3D* cloth);
extern "C" void EndHero(bool drawn);

// USA: DrawPartyMember_ov017_0218eafc
extern "C" ARM void DrawPartyMember_ov017_0218eafc(Struct_ov017_0218eafc* gameResources, int memberIndex) {
    GameState* gameState = GameState::GetInstance();
    void* effectManager = GetEffectManager_02057924();
    int isEffectDrawnFirst = func_ov017_021922ac(gameResources, (unsigned char)memberIndex);
    if (isEffectDrawnFirst) DrawAttachedEffects_02057ab8(effectManager, memberIndex);
    if (func_020100bc(gameState) == 0) return;

    Struct_020236dc_2* member = (Struct_020236dc_2*)gameState->GetPartyMemberByIndex(memberIndex);
    int firstPartIndex = memberIndex * 12 + 0x13;
    Object3D* firstPartObject = (Object3D*)gameState->GetGameObjectByIndex(firstPartIndex);
    if (member->obj3D_.GetFlag(0x200)) return;
    if (IsFadeInOnMove_02039d68((unsigned char*)member)) return;
    if (member->obj3D_.IsChild()) return;
    Model3D* model = member->obj3D_.pModel_;
    if (model == NULL) return;
    Nitro3DRenderContext* renderContext = model->unknown_flags_a8_0_ ? &model->renderContext_ : NULL;
    if (renderContext == NULL) return;

    bool isClippingApplied = true;
    if (TestFlags04((GameResources*)gameResources, 0x1000)) isClippingApplied = false;
    int combinedAlpha = member->obj3D_.GetCombinedAlpha();
    fix32_t alphaScaleFactor = member->obj3D_.GetAlphaScaleFactor();

    Vector3i savedPosition;
    if (func_02053cdc((int*)member)) {
        savedPosition = member->obj3D_.position_;
        Vector3i raisedPosition = savedPosition;
        raisedPosition.y += func_02053cd4((unsigned char*)member);
        member->obj3D_.position_ = raisedPosition;
        if (firstPartObject) firstPartObject->position_ = raisedPosition;
    }

    if ((member->memberFlags_18c_ & 1) && !(member->memberFlags_18c_ & 2) && member->obj3D_.IsVisible()) {
        member->obj3D_.PopulateRenderConfigWorld();
        Nitro3DRenderConfig::SubmitToFifo();
        gameResources->pCoffinModel_36c8_->SetAlpha(combinedAlpha);
        gameResources->pCoffinModel_36c8_->Draw(isClippingApplied);
        if (!isEffectDrawnFirst) DrawAttachedEffects_02057ab8(effectManager, memberIndex);
        return;
    }

    bool hero = memberIndex == gameState->protagonistObjectIndex_;
    if (hero) BeginHero(renderContext, firstPartObject ? firstPartObject->pModel_ : NULL);
    member->obj3D_.EnableFlag(0x20000);
    Vector3i drawnPosition;
    if (DrawGameObject_02032fdc(member, isClippingApplied, &drawnPosition)) {
        int firstHeadPartIndex = memberIndex * 12 + 0x14;
        int secondHeadPartIndex = memberIndex * 12 + 0x15;
        int thirdHeadPartIndex = memberIndex * 12 + 0x1b;
        int weaponObjectIndex = memberIndex * 12 + 0x1c;
        int shieldObjectIndex = memberIndex * 12 + 0x1d;
        unsigned char partObjectIndices[6] = {
            (unsigned char)(memberIndex * 12 + 0x13), (unsigned char)firstHeadPartIndex, (unsigned char)secondHeadPartIndex,
            (unsigned char)thirdHeadPartIndex, (unsigned char)weaponObjectIndex, (unsigned char)shieldObjectIndex
        };
        for (unsigned int i = 0; i < 6; i++) {
            Object3D* partObject = (Object3D*)gameState->GetGameObjectByIndex(partObjectIndices[i]);
            if (partObject) {
                partObject->SetInheritedAlpha(combinedAlpha);
                partObject->SetAlphaScaleFactor((fix16_t)alphaScaleFactor);
            }
        }

        if (!IsNPCCompanion_02061bd8((PartyMember_0205faf4_11*)member)) {
            int headBoneIndex = GetBoneIndexForSlot_02053eb4(member, 0);
            Nitro3D_GetBonePosDirMatrices(renderContext, NULL, NULL, headBoneIndex);
            Object3D* partObject = (Object3D*)gameState->GetGameObjectByIndex(firstHeadPartIndex);
            if (partObject) {
                Vector3fix scale = partObject->GetScale();
                GXFIFO_MATRIX_SCALE = scale.x;
                GXFIFO_MATRIX_SCALE = scale.y;
                GXFIFO_MATRIX_SCALE = scale.z;
                partObject->EnableFlag(0x8000);
                partObject->Draw(false);
            }
            partObject = (Object3D*)gameState->GetGameObjectByIndex(secondHeadPartIndex);
            if (partObject) {
                partObject->EnableFlag(0x8000);
                partObject->Draw(false);
            }
            partObject = (Object3D*)gameState->GetGameObjectByIndex(thirdHeadPartIndex);
            if (partObject && partObject->unknown_2_ >= 0) {
                partObject->EnableFlag(0x8000);
                partObject->Draw(false);
            }
            Nitro3D_GetBonePosDirMatrices(renderContext, NULL, NULL, GetBoneIndexForSlot_02053eb4(member, 3));
            partObject = (Object3D*)gameState->GetGameObjectByIndex(shieldObjectIndex);
            if (partObject && partObject->unknown_2_ > 0) {
                partObject->EnableFlag(0x8000);
                partObject->Draw(false);
            }
            if (member->memberFlags_18c_ & 0x20) {
                partObject = (Object3D*)gameState->GetGameObjectByIndex(weaponObjectIndex);
                if (partObject) {
                    partObject->EnableFlag(0x8000);
                    func_02031234(0x3244);
                    partObject->Draw(false);
                    partObject->DisableFlag(0x8000);
                }
            }
            if (memberIndex == 0) {
                Object3D* haloObject = GetHaloObject_ov017_021bdbcc(gameResources);
                if (haloObject) {
                    Nitro3D_GetBonePosDirMatrices(renderContext, NULL, NULL, headBoneIndex);
                    haloObject->EnableFlag(0x8000);
                    haloObject->Draw(false);
                }
            }
            if (member->obj3D_.IsParent()) member->obj3D_.DrawChildren(&member->obj3D_);
            if (memberIndex == 0) {
                Object3D* wingsObject = GetWingsObject_ov017_021bdbc0((unsigned char*)gameResources);
                if (wingsObject) {
                    Nitro3D_GetBonePosDirMatrices(renderContext, NULL, NULL, GetBoneIndexForSlot_02053eb4(member, 2));
                    wingsObject->EnableFlag(0x8000);
                    wingsObject->Draw(false);
                }
            }
            if (firstPartObject) {
                firstPartObject->position_ = drawnPosition;
                firstPartObject->rotation_ = member->obj3D_.rotation_;
                firstPartObject->Draw(false);
            }
        }
        DrawPartyMemberShadow_ov017_0218dba0(memberIndex);
        if (hero) EndHero(true);
        if (!isEffectDrawnFirst) DrawAttachedEffects_02057ab8(effectManager, memberIndex);
    } else if (hero) EndHero(false);

    if (func_02053cdc((int*)member)) {
        member->obj3D_.position_ = savedPosition;
        if (firstPartObject) firstPartObject->position_ = savedPosition;
    }
}
