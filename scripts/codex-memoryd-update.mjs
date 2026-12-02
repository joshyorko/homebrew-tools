#!/usr/bin/env node

import { readFileSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { pathToFileURL } from "node:url"

export const TARGETS = [
  "x86_64-unknown-linux-gnu",
  "aarch64-unknown-linux-gnu",
  "x86_64-apple-darwin",
  "aarch64-apple-darwin",
]

const STABLE_RELEASE_TAG = /^v((?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*))$/
const BUILD_VERSION = /^[0-9]{14}\.[0-9a-f]{12}$/

export function wolfiImage(workflow) {
  const images = [...workflow.matchAll(/^[ \t]*image:[ \t]*(.*)$/gm)].map((match) => match[1].trim())
  if (images.length !== 1 || !/^ghcr\.io\/joshyorko\/room-of-requirement:wolfi@sha256:[0-9a-f]{64}$/.test(images[0])) {
    throw new Error("Expected one immutable Wolfi image in the consumer workflow")
  }
  return images[0]
}

export function sourceVersion(source) {
  if (!source || !/^[0-9a-f]{40}$/.test(source.sha ?? "")) throw new Error("Invalid source commit")
  const date = source.commit?.committer?.date
  if (typeof date !== "string" || !Number.isFinite(Date.parse(date))) throw new Error("Invalid source commit date")
  const timestamp = new Date(date).toISOString().replace(/\D/g, "").slice(0, 14)
  return `${timestamp}.${source.sha.slice(0, 12)}`
}

export function latestStableRelease(pages) {
  if (!Array.isArray(pages)) throw new Error("Invalid release list")
  const releases = pages.flat()
  const byTag = new Map()
  for (const release of releases) {
    const tag = release?.tag_name
    if (!STABLE_RELEASE_TAG.test(tag ?? "")) continue
    if (byTag.has(tag)) throw new Error(`Ambiguous release tag: ${tag}`)
    byTag.set(tag, release)
  }
  const stable = [...byTag.values()].filter((release) =>
    release.draft === false && release.prerelease === false && release.immutable === true)
  stable.sort((left, right) => {
    const a = left.tag_name.slice(1).split(".").map(BigInt)
    const b = right.tag_name.slice(1).split(".").map(BigInt)
    for (let index = 0; index < a.length; index += 1) {
      if (a[index] !== b[index]) return a[index] > b[index] ? -1 : 1
    }
    return 0
  })
  return stable[0]?.tag_name ?? null
}

export function shouldUpdate(current, candidate) {
  if (!BUILD_VERSION.test(current ?? "") || !BUILD_VERSION.test(candidate ?? "")) {
    throw new Error("Invalid Homebrew build version")
  }
  return candidate > current
}

export function renderFormula(formula, version, checksums) {
  if (!BUILD_VERSION.test(version)) throw new Error("Invalid build version")
  if ((formula.match(/^  version "[^"]+"$/gm) ?? []).length !== 1) throw new Error("Expected one formula version")
  const current = formula.match(/^  version "([^"]+)"$/m)[1]
  if (!BUILD_VERSION.test(current)) throw new Error("Invalid current Homebrew build version")
  if (version < current) throw new Error(`Refusing to downgrade Homebrew formula from ${current} to ${version}`)
  const digests = new Map()
  for (const line of checksums.trim().split(/\r?\n/)) {
    const match = line.match(/^([0-9a-f]{64})\s+\*?(\S+)$/)
    if (!match) throw new Error("Invalid artifact checksum")
    if (digests.has(match[2])) throw new Error(`Duplicate checksum: ${match[2]}`)
    digests.set(match[2], match[1])
  }
  let rendered = formula.replace(/^  version "[^"]+"$/m, `  version "${version}"`)
    .replace(/^    skip "[^"]+"$/m, '    skip "Tap auto-update tracks signed immutable stable releases."')
  for (const target of TARGETS) {
    const asset = `codex-memoryd-${version}-${target}.tar.gz`
    const digest = digests.get(asset)
    if (!digest) throw new Error(`Artifact checksum missing: ${asset}`)
    const stanza = new RegExp(`url "[^"\\n]*${target}\\.tar\\.gz"\\n      sha256 "[^"]+"`, "g")
    if ((rendered.match(stanza) ?? []).length !== 1) throw new Error(`Expected one formula stanza for ${target}`)
    rendered = rendered.replace(stanza,
      `url "https://github.com/joshyorko/homebrew-tools/releases/download/codex-memoryd-#{version}/codex-memoryd-#{version}-${target}.tar.gz"\n      sha256 "${digest}"`)
  }
  if (digests.size !== TARGETS.length) throw new Error("Unexpected artifact checksum")
  if (version === current && rendered !== formula) {
    throw new Error("Existing Homebrew build version has different artifacts")
  }
  return rendered
}

function main() {
  const [command, ...args] = process.argv.slice(2)
  if (command === "version" && args.length === 1) {
    console.log(sourceVersion(JSON.parse(readFileSync(args[0], "utf8"))))
  } else if (command === "latest-release" && args.length === 1) {
    const release = latestStableRelease(JSON.parse(readFileSync(args[0], "utf8")))
    if (release) console.log(release)
  } else if (command === "should-update" && args.length === 2) {
    console.log(shouldUpdate(args[0], args[1]))
  } else if (command === "wolfi-image" && args.length === 1) {
    console.log(wolfiImage(readFileSync(args[0], "utf8")))
  } else if (command === "formula" && args.length === 3) {
    const [path, version, checksums] = args
    writeFileSync(path, renderFormula(readFileSync(path, "utf8"), version, readFileSync(checksums, "utf8")))
  } else {
    throw new Error("Usage: codex-memoryd-update.mjs version COMMIT.json | formula FORMULA VERSION SHA256SUMS | wolfi-image CONSUMER.yml")
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main()

