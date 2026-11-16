import XCTest
@testable import GlossXCore

final class ReviewCardTests: XCTestCase {
    func testPhrasePracticeShowsSelectionChineseNotParagraph() {
        let card = ReviewCard(
            id: "s1",
            kind: .phrase,
            mode: .cloze,
            target: "take into account",
            lemma: "",
            phonetic: "",
            pos: "",
            definitions: ["考虑"],
            english: "We must take into account all factors. Then we can decide what to do next.",
            chinese: "我们必须考虑所有因素。然后我们才能决定下一步做什么。",
            hostname: "example.com"
        )

        XCTAssertEqual(card.practiceChinese, "考虑")
    }

    func testPhraseWithoutOwnTranslationKeepsParagraphChinese() {
        let card = ReviewCard(
            id: "s1",
            kind: .phrase,
            mode: .cloze,
            target: "take into account",
            lemma: "",
            phonetic: "",
            pos: "",
            definitions: [],
            english: "We must take into account all factors.",
            chinese: "我们必须考虑所有因素。",
            hostname: "example.com"
        )

        XCTAssertEqual(card.practiceChinese, "我们必须考虑所有因素。")
    }

    func testWordPracticeChineseStaysTheExampleSentence() {
        let card = ReviewCard(
            id: "account",
            kind: .word,
            mode: .spell,
            target: "account",
            lemma: "account",
            phonetic: "",
            pos: "n",
            definitions: ["账户"],
            english: "Check the account before you leave.",
            chinese: "离开前核对一下账户。",
            hostname: "example.com"
        )

        XCTAssertEqual(card.practiceChinese, "离开前核对一下账户。")
    }
}
