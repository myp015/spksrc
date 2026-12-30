SPK_NAME = ddns-go
# Version defaults to the latest stable GitHub release (resolved at build
# time). Override on the command line with SPK_VERS=<version> to pin.
RESOLVE_VERSIONS := $(abspath $(dir $(lastword $(MAKEFILE_LIST))))/src/resolve-versions.sh
RESOLVED_VERSIONS := $(shell sh -c '$(RESOLVE_VERSIONS) 2>/dev/null')
LATEST_SPK_VERSION := $(patsubst SPK_VERSION=%,%,$(filter SPK_VERSION=%,$(RESOLVED_VERSIONS)))
SPK_VERS ?= $(LATEST_SPK_VERSION)
SPK_REV = 1
SPK_ICON = src/ddns-go.png

DEPENDS = cross/ddns-go

UNSUPPORTED_ARCHS = $(ARMv5_ARCHS)
# not supported by go:
UNSUPPORTED_ARCHS += $(PPC_ARCHS)

MAINTAINER = myp015
MAINTAINER_URL = https://github.com/myp015
DISABLE_GITHUB_MAINTAINER = 1
DESCRIPTION = Automatically obtain your public IPv4 or IPv6 address and resolve it to the corresponding domain name service. Supported domain service providers are: Aliyun, Aliyun ESA, Tencent, Dnspod, Cloudflare, Huawei, Callback, Baidu, Porkbun, GoDaddy, Namecheap, NameSilo, Name.com, Dynadot, DNSLA, Nowcn, Eranet, Gcore, IBM NS1 Connect.
DISPLAY_NAME = ddns-go
CHANGELOG = "1. Auto-fetch latest version from GitHub (override with SPK_VERS=<version>)."

HOMEPAGE = https://github.com/jeessy2/ddns-go
LICENSE = MIT

SERVICE_SETUP = src/service-setup.sh

STARTABLE = yes
SERVICE_USER = auto
SERVICE_PORT = 9876
ADMIN_PORT = $(SERVICE_PORT)

WIZARDS_TEMPLATES_DIR = src/wizard_templates

POST_STRIP_TARGET = ddns_go_extra_install

include ../../mk/spksrc.spk.mk

.PHONY: ddns_go_extra_install
ddns_go_extra_install:
	@install -d -m 755 $(STAGING_DIR)/var
	@install -m 644 src/environment-variables $(STAGING_DIR)/var/
