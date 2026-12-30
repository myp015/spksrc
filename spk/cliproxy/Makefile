SPK_NAME = cliproxy
# Version defaults to the latest stable GitHub release (resolved at build
# time). Override on the command line with SPK_VERS=<version> to pin.
RESOLVE_VERSIONS := $(abspath $(dir $(lastword $(MAKEFILE_LIST))))/src/resolve-versions.sh
RESOLVED_VERSIONS := $(shell sh -c '$(RESOLVE_VERSIONS) 2>/dev/null')
LATEST_SPK_VERSION := $(patsubst SPK_VERSION=%,%,$(filter SPK_VERSION=%,$(RESOLVED_VERSIONS)))
SPK_VERS ?= $(LATEST_SPK_VERSION)
SPK_REV = 10
SPK_ICON = src/cliproxy.png

DEPENDS = cross/cliproxy

UNSUPPORTED_ARCHS = $(ARMv5_ARCHS)
# not supported by go:
UNSUPPORTED_ARCHS += $(PPC_ARCHS)

MAINTAINER = myp015
MAINTAINER_URL = https://github.com/myp015
DISABLE_GITHUB_MAINTAINER = 1
DESCRIPTION = OpenAI/Gemini/Claude/Codex compatible proxy API server for CLI tools. 管理后台默认密码: 123456.
DISPLAY_NAME = CLIProxyAPI
CHANGELOG = "1. Follow upstream CLIProxyAPI v8 (latest resolved at build time; v8.0.64 at release). 2. Build with Go 1.26.10. 3. Keep DSM .url shortcut opening /management.html and ADMIN_URL=/management.html. 4. Plugins are compiled out (CGO_ENABLED=0)."

HOMEPAGE = https://github.com/router-for-me/CLIProxyAPI
LICENSE = MIT

SERVICE_SETUP = src/service-setup.sh

STARTABLE = yes
SERVICE_USER = auto
SERVICE_PORT = 8317
SERVICE_URL = /management.html
ADMIN_PORT = $(SERVICE_PORT)
ADMIN_URL = /management.html
NO_SERVICE_SHORTCUT = no
DSM_UI_DIR = app

POST_STRIP_TARGET = cliproxy_extra_install

include ../../mk/spksrc.spk.mk

.PHONY: cliproxy_extra_install
cliproxy_extra_install:
	@install -d -m 755 $(STAGING_DIR)/var
	@install -m 644 src/config.yaml $(STAGING_DIR)/var/
	@install -d -m 755 $(STAGING_DIR)/app
	@cp -rf src/app/* $(STAGING_DIR)/app/
