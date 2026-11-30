import csv
import json
import os
import re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE_PATH = os.path.join(ROOT, "frontend", "public", "data", "songs", "aaradhanai-geethangal.json")
WEBSITE_PATH = os.path.join(ROOT, "frontend", "public", "data", "songs", "aaradhanai-geethangal-861.json")
APPROVED_PATH = os.path.join(ROOT, "scripts", "aaradhanai-approved-overrides.json")
CSV_REPORT = os.path.join(ROOT, "aaradhanai-verification-report.csv")
JSON_REPORT = os.path.join(ROOT, "aaradhanai-verification-report.json")


def main():
    with open(SOURCE_PATH, "r", encoding="utf-8") as f:
        source_songs = json.load(f)["songs"]
    with open(WEBSITE_PATH, "r", encoding="utf-8") as f:
        website_songs = json.load(f)["songs"]

    approved_overrides = {}
    if os.path.exists(APPROVED_PATH):
        with open(APPROVED_PATH, "r", encoding="utf-8") as f:
            approved_overrides = json.load(f)

    primary_source = {}
    source_duplicates = []
    for s in source_songs:
        num = s["songNumber"]
        if num in primary_source:
            source_duplicates.append({"songNumber": num, "originalOrder": s["originalOrder"], "sourceResource": s.get("sourceResource")})
        else:
            primary_source[num] = s

    website_by_num = {}
    website_duplicates = []
    for s in website_songs:
        num = s["songNumber"]
        if num in website_by_num:
            website_duplicates.append(num)
        else:
            website_by_num[num] = s

    expected = set(range(1, 862))
    actual = set(website_by_num.keys())
    missing_songs = sorted(expected - actual)
    extra_songs = sorted(actual - expected)

    exact_source_matches = 0
    approved_differences = []
    unapproved_differences = []

    for num in sorted(actual & expected):
        src = primary_source.get(num)
        web = website_by_num[num]
        override = approved_overrides.get(str(num))

        # Check lyrics vs verses consistency and unwanted '>'
        split_verses = [v.strip() for v in re.split(r"\n\s*\n", web["lyrics"]) if v.strip()]
        if split_verses != web["verses"]:
            unapproved_differences.append({"songNumber": num, "type": "lyrics_verses_inconsistency", "sourceText": str(len(split_verses)), "websiteText": str(len(web["verses"]))})
            continue
        if ">" in web["titleTamil"] or ">" in web["lyrics"]:
            unapproved_differences.append({"songNumber": num, "type": "unwanted_gt_character", "sourceText": "", "websiteText": web["titleTamil"]})
            continue

        if not src:
            unapproved_differences.append({"songNumber": num, "type": "missing_in_source", "sourceText": "", "websiteText": web["titleTamil"]})
            continue

        matches_source = (
            src["titleTamil"] == web["titleTamil"]
            and src["lyrics"] == web["lyrics"]
            and src["verses"] == web["verses"]
        )

        if matches_source:
            exact_source_matches += 1
        elif override and (
            override["titleTamil"] == web["titleTamil"]
            and override["lyrics"] == web["lyrics"]
            and override["verses"] == web["verses"]
        ):
            approved_differences.append({"songNumber": num, "reason": override.get("reason", "Approved override")})
        else:
            if src["titleTamil"] != web["titleTamil"]:
                unapproved_differences.append({"songNumber": num, "type": "title_mismatch", "sourceText": src["titleTamil"], "websiteText": web["titleTamil"]})
            if src["lyrics"] != web["lyrics"]:
                unapproved_differences.append({"songNumber": num, "type": "lyrics_mismatch", "sourceText": src["lyrics"], "websiteText": web["lyrics"]})
            if src["verses"] != web["verses"]:
                unapproved_differences.append({"songNumber": num, "type": "verses_mismatch", "sourceText": str(len(src["verses"])), "websiteText": str(len(web["verses"]))})

    with open(CSV_REPORT, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=["songNumber", "type", "sourceText", "websiteText"])
        writer.writeheader()
        writer.writerows(unapproved_differences)

    report = {
        "totalSongsChecked": len(website_songs),
        "exactSourceMatches": exact_source_matches,
        "approvedDifferencesCount": len(approved_differences),
        "unapprovedDifferencesCount": len(unapproved_differences),
        "missingSongs": missing_songs,
        "extraSongs": extra_songs,
        "websiteDuplicates": website_duplicates,
        "sourceDuplicateRecords": source_duplicates,
        "approvedDifferences": approved_differences,
        "unapprovedDifferences": unapproved_differences,
    }
    with open(JSON_REPORT, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)

    print("=== AARADHANAIGEETHANGAL 861-SONG AUDIT ===")
    print(f"Total songs checked    : {report['totalSongsChecked']}")
    print(f"Exact source matches   : {report['exactSourceMatches']}")
    print(f"Approved differences   : {report['approvedDifferencesCount']}")
    print(f"Unapproved differences : {report['unapprovedDifferencesCount']}")
    print(f"Missing songs (1..861) : {len(missing_songs)}")
    print(f"Extra songs            : {len(extra_songs)}")
    print(f"Website duplicates     : {len(website_duplicates)}")


if __name__ == "__main__":
    main()
