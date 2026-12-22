import { afterEach, describe, expect, it } from "vitest";
import { setLang } from "./i18n";
import { device, savedInVault } from "./wording";

afterEach(() => setLang("zh"));

describe("wording that depends on the system", () => {
  it("says Mac or the computer, this Mac or Credential Manager, in Chinese", () => {
    expect(device(false)).toBe("这台 Mac");
    expect(device(true)).toBe("这台电脑");
    expect(savedInVault(false)).toBe("已保存在这台 Mac 上");
    expect(savedInVault(true)).toBe("已保存在凭据管理器");
  });

  it("and in English", () => {
    setLang("en");
    expect(device(false)).toBe("this Mac");
    expect(device(true)).toBe("this PC");
    expect(savedInVault(false)).toBe("Saved on this Mac");
    expect(savedInVault(true)).toBe("Saved in Credential Manager");
  });
});
